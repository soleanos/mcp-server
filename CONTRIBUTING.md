# Guide de contribution

Merci de votre intérêt pour ce projet !

## Prérequis

- **Node.js** `>= 22.0.0` (Node 24 recommandé)
- **pnpm** (`corepack enable`)

## Installation & Vérifications locales

```bash
pnpm install --frozen-lockfile
pnpm run lint   # ESLint + tsc --noEmit
pnpm test       # Suite de tests Vitest
```

## Ajouter un outil MCP

1. Créez un fichier dans `src/tools/<service>/monOutil.ts` en utilisant la factory adaptée (`createGitlabTool`, `createJiraTool`, `createSonarTool` ou `createGenericTool`).
2. Définissez le schéma des paramètres avec `zod` et renseignez `readOnlyHint` (`true` pour les outils de lecture seule).
3. Enregistrez l'outil dans `src/tools/loader.ts` (`StaticToolLoader`).
4. Ajoutez les tests unitaires associés (service et/ou loader).
5. Mettez à jour la liste des outils dans `README.md` et `AGENTS.md`.

## Ajouter un prompt

1. Ajoutez un fichier Markdown dans `src/prompts/<nom>.md` avec un front-matter `description` et `mode: "agent"`.
2. Utilisez `${args.nomVariable}` pour les paramètres dynamiques (détectés automatiquement au démarrage).

## Conventions

- **Commits** : suivez [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`, `test:`...).
- **Qualité** : ne commitez jamais de tokens, cookies, identifiants OAuth réels ou URLs d'instances privées.
