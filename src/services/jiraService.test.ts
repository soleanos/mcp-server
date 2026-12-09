import { afterEach, expect, test, vi } from "vitest";
import { JiraService, MAX_JIRA_ATTACHMENT_BYTES } from "./jiraService.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

test("getAttachment routes Jira content URLs through the configured proxy", async () => {
  const service = new JiraService();
  const requestedUrls: string[] = [];
  const responses = [
    new Response(
      JSON.stringify({
        id: "123",
        filename: "diagram.png",
        size: 3,
        mimeType: "image/png",
        content:
          "https://jira.example.test/jira/secure/attachment/123/diagram.png",
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" },
      },
    ),
    new Response(new Uint8Array([1, 2, 3]), {
      status: 200,
      headers: {
        "content-type": "image/png",
        "content-length": "3",
      },
    }),
  ];

  vi.spyOn(service, "fetchData").mockImplementation((url) => {
    requestedUrls.push(url);
    const response = responses.shift();
    if (!response) throw new Error("Unexpected Jira request");
    return Promise.resolve(response);
  });

  const result = await service.getAttachment("123");

  expect(requestedUrls).toEqual([
    "http://localhost:8123/jira/rest/api/2/attachment/123",
    "http://localhost:8123/jira/secure/attachment/123/diagram.png",
  ]);
  expect(result.mimeType).toBe("image/png");
  expect(Array.from(result.content)).toEqual([1, 2, 3]);
});

test("getAttachment rejects metadata larger than the MCP safety limit", async () => {
  const service = new JiraService();
  const fetchData = vi.spyOn(service, "fetchData").mockResolvedValue(
    new Response(
      JSON.stringify({
        id: "456",
        filename: "large.bin",
        size: MAX_JIRA_ATTACHMENT_BYTES + 1,
        mimeType: "application/octet-stream",
        content: "https://jira.example.test/jira/secure/attachment/456",
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" },
      },
    ),
  );

  await expect(service.getAttachment("456")).rejects.toThrow(
    "byte limit",
  );
  expect(fetchData).toHaveBeenCalledTimes(1);
});

test("addAttachment uploads a multipart file with Jira's CSRF header", async () => {
  const service = new JiraService();
  let request: RequestInit | undefined;
  const fetchData = vi.spyOn(service, "fetchData").mockImplementation(
    (_url, options) => {
      request = options;
      return Promise.resolve(
        new Response(
          JSON.stringify([{
            id: "789",
            filename: "diagram.png",
            size: 3,
            mimeType: "image/png",
            content: "https://jira.example.test/jira/secure/attachment/789",
          }]),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
      );
    },
  );

  const attachments = await service.addAttachment(
    "PROJ-123",
    "diagram.png",
    new Uint8Array([1, 2, 3]),
    "image/png",
  );

  expect(attachments).toMatchObject([
    { id: "789", filename: "diagram.png", mimeType: "image/png" },
  ]);
  expect(fetchData).toHaveBeenCalledWith(
    "http://localhost:8123/jira/rest/api/2/issue/PROJ-123/attachments",
    expect.any(Object),
    30_000,
  );
  expect(request?.method).toBe("POST");
  const headers = new Headers(request?.headers);
  expect(headers.get("X-Atlassian-Token")).toBe("no-check");
  expect(headers.get("Content-Type")).toBeNull();

  const body = request?.body;
  expect(body).toBeInstanceOf(FormData);
  if (!(body instanceof FormData)) {
    throw new Error("Expected Jira attachment upload to use FormData");
  }
  const file = body.get("file");
  if (!file || typeof file === "string") {
    throw new Error("Expected Jira attachment upload to include a file");
  }
  expect(file.name).toBe("diagram.png");
  expect(file.type).toBe("image/png");
  expect(Array.from(new Uint8Array(await file.arrayBuffer()))).toEqual([
    1,
    2,
    3,
  ]);
});

test("addAttachment rejects files larger than the MCP safety limit", async () => {
  const service = new JiraService();
  const fetchData = vi.spyOn(service, "fetchData");

  await expect(
    service.addAttachment(
      "PROJ-123",
      "large.png",
      new Uint8Array(MAX_JIRA_ATTACHMENT_BYTES + 1),
      "image/png",
    ),
  ).rejects.toThrow("byte limit");

  expect(fetchData).not.toHaveBeenCalled();
});

test("addAttachment reports Jira upload errors", async () => {
  const service = new JiraService();
  vi.spyOn(service, "fetchData").mockResolvedValue(
    new Response("Attachments are disabled", { status: 403 }),
  );

  await expect(
    service.addAttachment(
      "PROJ-123",
      "diagram.png",
      new Uint8Array([1, 2, 3]),
      "image/png",
    ),
  ).rejects.toThrow(
    "Jira addAttachment failed (403): Attachments are disabled",
  );
});
