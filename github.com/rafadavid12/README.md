README para containerized-games
# Containerized Games

![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker)
![Kubernetes](https://img.shields.io/badge/Kubernetes-326CE5?logo=kubernetes)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript)

Classic web games — Asteroids, Pac-Man and multiplayer Snake — containerized with Docker and orchestrated with Kubernetes.

Built with Docker, Docker Compose and Kubernetes.

## Status

Finished (October–November 2026).

## Games

- **Asteroids** — static JavaScript game served with nginx in Docker (Docker Compose, port 8085)
- **Pac-Man** — static JavaScript game served with nginx in Docker (Docker Compose, port 8090)
- **Snake** — real-time multiplayer with WebSockets (Node.js + Express + sqlite3); Top 10 scores saved in a SQLite database; deployed on Kubernetes with a LoadBalancer service and persistent storage (PVC)

## Structure

```
containerized-games/
├── practica3-asteroids/
│   ├── Dockerfile            # nginx:alpine, serves the static game
│   ├── docker-compose.yml    # port 8085 → 80
│   ├── nginx.conf
│   └── src/
│       ├── game.js
│       ├── index.html
│       └── style.css
├── practica-pacman/
│   ├── Dockerfile            # nginx:alpine, serves the static game
│   ├── docker-compose.yml    # port 8090 → 80
│   ├── nginx.conf
│   └── src/
│       ├── game.js
│       ├── index.html
│       └── style.css
└── practica4-snake/
    ├── Dockerfile            # node:20-alpine, Express + WebSockets
    ├── docker-compose.yml    # port 3050 → 3000, data volume
    ├── package.json
    ├── server.js
    ├── data/
    │   └── snake_top10.db   # SQLite, Top 10 scores
    ├── k8s/
    │   ├── deployment.yaml
    │   ├── pvc.yaml
    │   └── service-loadbalancer.yaml
    └── src/
        └── public/
            ├── client.js
            ├── index.html
            └── style.css
```

## Getting started

Each game runs from its own folder:

```bash
cd practica3-asteroids
docker compose up
# Play at http://localhost:8085

cd practica-pacman
docker compose up
# Play at http://localhost:8090

cd practica4-snake
docker compose up
# Play at http://localhost:3050
```

For Kubernetes (Snake):

```bash
kubectl apply -f practica4-snake/k8s/
```
