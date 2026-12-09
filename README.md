# MCP Dev Server — GitHub, GitLab, Jira & SonarQube

[![CI](https://github.com/soleanos/mcp-server/actions/workflows/ci.yml/badge.svg)](https://github.com/soleanos/mcp-server/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22%20(24%20rec.)-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Native%20Strip%20Types-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![MCP SDK](https://img.shields.io/badge/MCP%20SDK-v2-111827)](https://modelcontextprotocol.io/)
[![Hono](https://img.shields.io/badge/Hono-v4-E36002?logo=hono&logoColor=white)](https://hono.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Un serveur **Model Context Protocol (MCP)** prêt pour la production et l'extension, construit avec **Node.js**, **Hono** et le **MCP TypeScript SDK v2**. Il expose **33 outils** et **4 prompts** pour connecter directement votre assistant IA (VS Code Copilot, Claude, Cursor, etc.) à vos workflows **GitHub**, **GitLab**, **Jira** et **SonarQube**.

---

## ✨ Fonctionnalités clés

- **🐙 Intégration GitHub (7 outils)** : liste et lecture des Pull Requests, diffs unifiés, commentaires, liste/création d'issues et suivi des workflows GitHub Actions (avec détail des jobs en échec).
- **🦊 Intégration GitLab complète (15 outils)** : lecture et listing des Merge Requests, diffs, discussions inline, versions de MR, gestion des issues, suivi des pipelines CI/CD et des jobs en échec, nettoyage d'artefacts.
- **📋 Intégration Jira complète (7 outils)** : recherche JQL, lecture, création, mise à jour (avec transitions de statut), commentaires et gestion sécurisée des pièces jointes (téléchargement et upload multipart).
- **📊 Intégration SonarQube complète (4 outils)** : Quality Gates, couverture de code globale et ligne par ligne, recherche de projets (avec résolution automatique de clé depuis un chemin GitLab) et détail des issues/hotspots.
- **📝 Prompts dynamiques intégrés** : templates Markdown avec substitution automatique des arguments (`${args.variable}`).
- **🔐 Authentification OAuth 2.0** : découverte OAuth (`.well-known/oauth-authorization-server`, `.well-known/oauth-protected-resource`) adossée à GitLab, et tokens dédiés par header (`X-GitHub-Token`, `X-Sonar-Token`) ou variable d'environnement (`GITHUB_TOKEN`).
- **🌐 Proxy SSO de développement optionnel** : proxy local intégré (`src/core/proxy.ts`) utilisant Playwright + Microsoft Edge pour gérer les instances auto-hébergées derrière un portail SSO/MFA.
- **🐳 Prêt pour le conteneur** : `Dockerfile` multi-stage Node 24 Alpine, `docker-compose.yml` avec healthcheck et workflow GitHub Actions CI.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    Client["Client IA / IDE<br/>(VS Code, Claude, Cursor)"] -->|HTTP + Bearer OAuth / Headers| MCP["Serveur MCP<br/>(Hono + MCP SDK v2 :3000)"]
    MCP -->|REST API + X-GitHub-Token| GH["GitHub API"]
    MCP -->|Direct HTTPS| GL["GitLab API v4"]
    MCP -->|Direct HTTPS| JR["Jira REST API v2"]
    MCP -->|Direct HTTPS| SQ["SonarQube Web API"]
    MCP -.->|Mode dev avec SSO| Proxy["Proxy SSO Dev<br/>(:8123 + Playwright Edge)"]
    Proxy -.-> GL
    Proxy -.-> JR
    Proxy -.-> SQ
```

---

## 🚀 Démarrage rapide

### Prérequis

- **Node.js** `>= 22.0.0` (Node 24 recommandé)
- **pnpm** (`corepack enable`)
- Une instance **GitLab** (et optionnellement **GitHub**, **Jira** et **SonarQube**)

### 1. Installation

```bash
git clone https://github.com/soleanos/mcp-server.git
cd mcp-server
corepack enable
pnpm install --frozen-lockfile
```

### 2. Configuration

Deux modes de configuration sont disponibles et combinables (les variables d'environnement surchargent les fichiers JSON) :

- **Via `.env` (recommandé)** :

```bash
cp .env.example .env
```

Variables principales dans `.env` :

| Variable | Description | Défaut |
| --- | --- | --- |
| `PORT` | Port HTTP du serveur MCP | `3000` |
| `PUBLIC_URL` | URL publique utilisée pour la découverte OAuth | `http://localhost:3000` |
| `NODE_ENV` | `development` ou `production` | `development` |
| `LOG_LEVEL` | `debug`, `info`, `warn`, `error`, `fatal` | `info` |
| `GITHUB_API_URL` | URL de l'API GitHub (ou GitHub Enterprise Server) | `https://api.github.com` |
| `GITHUB_TOKEN` | PAT GitHub utilisé en fallback si le header `X-GitHub-Token` est absent | `""` |
| `GITLAB_URL` | URL de base de votre instance GitLab | depuis `config-*.json` |
| `SONAR_URL` | URL de base de votre instance SonarQube | depuis `config-*.json` |
| `JIRA_URL` | URL de base de votre instance Jira | depuis `config-*.json` |
| `OAUTH_ENABLED` | Active/désactive les routes de découverte OAuth (`true`/`false`) | `true` |
| `OAUTH_CLIENT_ID` | Client ID de votre application OAuth GitLab | `your-gitlab-oauth-client-id` |
| `PROXY_ENABLED` | Active le proxy SSO local en dev (`true`/`false`) | `false` / `config-dev.json` |
| `PROXY_PORT` | Port du proxy SSO local | `8123` |
| `PROXY_PORTAL_URL` | URL racine du portail hébergeant GitLab / SonarQube | `https://portal.example.com` |
| `PROXY_JIRA_URL` | URL racine de l'instance Jira | `https://jira.example.com` |
| `PROXY_SSO_LOGIN_HOSTS` | Hôtes IdP SSO séparés par des virgules (ex: `sso.example.com`) | `""` |

- **Via fichiers JSON** : modifiez [src/config/config-dev.json](src/config/config-dev.json) et [src/config/config-prod.json](src/config/config-prod.json).

> 💡 **Application OAuth GitLab** : créez une application OAuth dans votre profil/instance GitLab avec les scopes `api` et `read_user` (et l'URI de redirection de votre client MCP), puis renseignez son `clientId`.

### 3. Lancement

```bash
# Développement avec rechargement à chaud (TypeScript natif sans étape de compilation)
pnpm run dev

# Production
NODE_ENV=production pnpm run start
```

Vérifiez que le serveur répond :

```bash
curl http://localhost:3000/health
# {"status":"ok"}
```

### 4. Lancement avec Docker / Docker Compose

```bash
# Avec Docker Compose (charge automatiquement .env si présent)
docker compose up --build -d

# Ou directement avec Docker
docker build -t mcp-sample .
docker run -d -p 3000:3000 --env-file .env mcp-sample
```

---

## 🔌 Configuration des clients MCP

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "local": {
      "url": "http://localhost:3000/mcp",
      "type": "http",
      "headers": {
        "X-Sonar-Token": "${input:sonarToken}",
        "X-GitHub-Token": "${input:githubToken}"
      }
    }
  },
  "inputs": [
    {
      "id": "sonarToken",
      "type": "promptString",
      "description": "Token d'accès utilisateur SonarQube",
      "password": true
    },
    {
      "id": "githubToken",
      "type": "promptString",
      "description": "Personal Access Token GitHub (optionnel si GITHUB_TOKEN est défini)",
      "password": true
    }
  ]
}
```

### Client MCP HTTP générique (Cursor, Claude, etc.)

- **Endpoint MCP** : `http://localhost:3000/mcp`
- **Authentification** : OAuth 2.0 Bearer Token (découverte automatique sur `/.well-known/oauth-authorization-server`) ou header `Authorization: Bearer <gitlab-token>`
- **Headers optionnels** :
  - `X-GitHub-Token: <votre-pat-github>` (ou variable d'environnement `GITHUB_TOKEN`)
  - `X-Sonar-Token: <votre-token-sonarqube>`

---

## 🛠️ Outils MCP disponibles (33)

Tous les outils sont exposés avec le préfixe configuré dans votre client MCP (par exemple `mcp_local_<nomOutil>` dans VS Code).

### 🐙 GitHub (7 outils)

| Outil | Mode | Description |
| --- | --- | --- |
| `listGithubPullRequests` | Lecture | Liste les Pull Requests d'un dépôt GitHub avec filtres (`state`, `head`, `base`, tri, pagination). |
| `getGithubPullRequest` | Lecture | Récupère les détails complets d'une Pull Request GitHub par son numéro. |
| `getGithubPullRequestDiff` | Lecture | Récupère le diff unifié d'une Pull Request GitHub. |
| `commentGithubPullRequest` | Écriture | Publie un commentaire Markdown sur une Pull Request GitHub. |
| `listGithubIssues` | Lecture | Liste les issues d'un dépôt GitHub avec filtres (`state`, `labels`, `assignee`, `creator`). |
| `createGithubIssue` | Écriture | Crée une nouvelle issue dans un dépôt GitHub (titre, corps, assignés, labels, milestone). |
| `getGithubWorkflowRuns` | Lecture | Récupère les exécutions récentes de workflows GitHub Actions et les jobs en échec si le dernier run a échoué. |

### 🦊 GitLab (15 outils)

| Outil | Mode | Description |
| --- | --- | --- |
| `listGitlabMergeRequests` | Lecture | Liste les Merge Requests d'un projet avec filtres (`state`, `author_username`, `assignee_username`, `labels`, `search`, branches, pagination). |
| `getGitlabPullRequest` | Lecture | Récupère les détails complets d'une Merge Request par projet et IID. |
| `getGitlabPullRequestDiff` | Lecture | Récupère le diff formaté d'une Merge Request (avec filtrage des lockfiles/assets et troncature intelligente). |
| `commentGitlabPullRequest` | Écriture | Publie un commentaire général sur une Merge Request. |
| `getGitlabMergeRequestVersions` | Lecture | Liste les versions (pushs) d'une Merge Request et leurs `base_commit_sha`, `start_commit_sha`, `head_commit_sha`. |
| `getGitlabMergeRequestVersionDiff` | Lecture | Récupère le diff d'une version spécifique d'une Merge Request. |
| `createGitlabMrDiscussion` | Écriture | Crée un fil de discussion inline sur une ligne précise du diff (ou un fil général). |
| `getGitlabMergeRequestOpenDiscussions` | Lecture | Liste les fils de discussion non résolus d'une Merge Request. |
| `resolveGitlabMrDiscussion` | Écriture | Marque un ou plusieurs fils de discussion comme résolus. |
| `getGitlabPipelineStatus` | Lecture | Récupère le statut des pipelines CI/CD d'un projet, d'une branche, d'une MR ou d'un pipeline donné, avec les jobs en échec. |
| `listGitlabIssues` | Lecture | Liste les issues accessibles avec filtres avancés (assigné, auteur, labels, milestones, dates, etc.). |
| `getGitlabIssue` | Lecture | Récupère le détail d'une issue GitLab par son ID global. |
| `createGitlabIssue` | Écriture | Crée une nouvelle issue dans un projet GitLab. |
| `editGitlabIssue` | Écriture | Met à jour une issue existante (titre, description, état, labels, assignés, etc.). |
| `cleanGitlabProjectArtifacts` | Écriture | Planifie la suppression des artefacts CI/CD éligibles d'un projet (requiert `confirm: true`). |

### 📋 Jira (7 outils)

| Outil | Mode | Description |
| --- | --- | --- |
| `searchJiraIssues` | Lecture | Recherche des tickets Jira via une requête JQL. |
| `getJiraIssue` | Lecture | Récupère tous les champs, commentaires et métadonnées d'un ticket Jira (ex. `PROJ-123`). |
| `createJiraIssue` | Écriture | Crée un nouveau ticket Jira (projet, type, résumé, description, priorité, labels, champs personnalisés). |
| `updateJiraIssue` | Écriture | Met à jour les champs d'un ticket et/ou effectue une transition de statut. |
| `addJiraComment` | Écriture | Ajoute un commentaire sur un ticket Jira. |
| `getJiraAttachment` | Lecture | Télécharge une pièce jointe Jira (texte ou image/binaire encodé MCP avec limite de taille sécurisée). |
| `addJiraAttachment` | Écriture | Génère une URL d'upload éphémère ou transfère directement un fichier local/contenu base64 vers un ticket Jira. |

### 📊 SonarQube (4 outils)

| Outil | Mode | Description |
| --- | --- | --- |
| `sonarProjectInfo` | Lecture | Recherche un projet SonarQube (`operation=search`) ou lit ses métadonnées (`operation=get`). |
| `sonarStatus` | Lecture | Retourne le statut Quality Gate et les métriques pour une branche ou une MR, ou liste les branches/PRs analysées. |
| `sonarCoverage` | Lecture | Retourne la couverture globale, sur le nouveau code, ou ligne par ligne pour un fichier donné. |
| `sonarIssueDetails` | Lecture | Récupère les bugs, vulnérabilités, code smells et security hotspots filtrés par sévérité et statut. |

> 💡 Les outils SonarQube acceptent directement un chemin GitLab avec `/` (ex. `my-org/my-app`) et résolvent automatiquement les variantes `-`, `:`, `_` ou nom court.

---

## 📝 Prompts intégrés (4)

Les fichiers Markdown dans `src/prompts/` sont chargés automatiquement au démarrage :

| Prompt | Argument(s) | Rôle |
| --- | --- | --- |
| `/review` | `code` | Revue de code structurée en français (qualité, sécurité, performance, maintenabilité) avec extraits Avant/Après et tableau de score. |
| `/git-commit-message` | *(selon diff)* | Génère un message de commit conforme à la spécification **Conventional Commits 1.0.0**. |
| `/dormeter` | `UserStory` | Évalue la **Definition of Ready (DOR)** d'une User Story Jira (effort, complétion 1–100, OK/KO, justification, fiabilité). |
| `/create-agentsmd` | *(aucun)* | Analyse le dépôt courant et génère un fichier `AGENTS.md` structuré pour les assistants IA. |

---

## 🌐 Proxy SSO de développement (optionnel)

Si vos instances GitLab, Jira ou SonarQube sont protégées par un portail SSO/MFA d'entreprise ou un certificat interne :

1. Activez `proxy.enabled: true` dans `src/config/config-dev.json` (ou `PROXY_ENABLED=true`).
2. Renseignez `portalUrl`, `jiraUrl` et éventuellement `ssoLoginHosts` (ex. `["sso.example.com"]`) pour détecter les redirections vers votre fournisseur d'identité.
3. Démarrez avec `pnpm run dev` : au premier appel, le proxy ouvre **Microsoft Edge** via Playwright afin que vous validiez la connexion SSO/MFA, puis met en cache les cookies dans `.portal-cookie` et `.jira-cookie` (ignorés par Git).
4. Pour forcer une reconnexion, supprimez simplement `.portal-cookie` et/ou `.jira-cookie`.

---

## 📁 Structure du projet

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/         # Templates de bugs et de demandes d'évolution
│   ├── workflows/ci.yml        # CI GitHub Actions (lint, typecheck, tests, Docker)
│   ├── dependabot.yml          # Mises à jour automatiques npm / Actions / Docker
│   └── PULL_REQUEST_TEMPLATE.md
├── src/
│   ├── auth/                   # Authentification Bearer GitLab & découverte OAuth
│   ├── config/                 # Fichiers config-dev.json et config-prod.json
│   ├── core/                   # Serveur Hono, ConfigManager, proxy SSO, route upload Jira
│   ├── prompts/                # Chargeur et templates Markdown (*.md)
│   ├── services/               # Clients API (GitHub, GitLab, Jira, SonarQube, Logger) + tests
│   ├── test/                   # Helpers d'assertions pour les tests
│   ├── tools/                  # Registre et outils MCP (github/, gitlab/, jira/, sonar/)
│   └── utils/                  # Utilitaires de validation
├── .env.example                # Exemple de configuration par variables d'environnement
├── AGENTS.md                   # Instructions de contexte pour agents IA
├── CONTRIBUTING.md             # Guide de contribution
├── Dockerfile                  # Build multi-stage Node 24 Alpine
├── docker-compose.yml          # Orchestration locale avec healthcheck
└── package.json
```

---

## 💻 Commandes de développement

```bash
pnpm run dev          # Serveur en mode watch (Node --experimental-strip-types)
pnpm run build        # Vérification TypeScript (tsc --noEmit)
pnpm run start        # Démarrage en mode standard
pnpm run lint         # ESLint + vérification de types TypeScript
pnpm run lint:fix     # Correction automatique ESLint
pnpm test             # Exécution de la suite de tests Vitest
```

---

## 🤝 Contribution & Licence

Les contributions sont les bienvenues ! Consultez [CONTRIBUTING.md](CONTRIBUTING.md) avant d'ouvrir une Pull Request.

Ce projet est distribué sous licence **MIT** — voir le fichier [LICENSE](LICENSE).
