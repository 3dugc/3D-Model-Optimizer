---
description: Docker Compose conventions for running, testing, and debugging the project locally
---

# Local Run Conventions

This project depends on several system-level tools (KTX-Software/toktx, FBX2glTF, COLLADA2GLTF, Python USD/STEP libraries, etc.), which are preinstalled only in the Docker image. Therefore:

## Mandatory Rules

- When running, testing, or debugging this project locally, you must use the `docker compose` environment; running the service directly on the host is prohibited.
- Start the service: `docker compose up --build`
- Start in background: `docker compose up --build -d`
- View logs: `docker compose logs -f`
- Stop the service: `docker compose down`
- Enter the container for debugging: `docker compose exec glb-optimizer sh`
- Run tests inside the container: `docker compose exec glb-optimizer npm test`

## Reason

- The Dockerfile installs dependencies such as KTX-Software, FBX2glTF, COLLADA2GLTF, and Python usd-core/cadquery, which are typically not available on the host.
- `docker-compose.yml` already configures port mapping (3000:3000), resource directory mount (./resource:/app/resource), and health checks.
- Running `npm start` or `node dist/index.js` directly on the host will fail due to missing system dependencies.

## Notes

- After modifying code, a rebuild is required: `docker compose up --build`
- To change environment variables, configure them in the `environment` section of `docker-compose.yml`; do not set them on the host.
