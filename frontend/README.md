# Frontend – Ferretería Cafetera

Página web (HTML + CSS + JavaScript, sin frameworks) que usa **solo** el API Gateway.
nginx sirve la página y reenvía `/api/` al Gateway (`http://gateway:8000`), por eso no necesita CORS.

Secciones: Inicio (dashboard), Proveedores (lista y alta), Productos (lista y búsqueda), Reportes
(dashboard, existencias, valorización, rotación, sugerencias). Proveedores y Reportes se muestran
solo al ADMINISTRADOR; el Gateway valida los permisos de todas formas.

## Docker Compose (desarrollo)
Pega el bloque de `docker-compose.frontend.yml` en `services:` del compose de la raíz y ejecuta:
    docker compose up -d --build frontend
Abre http://localhost:8081

## Kubernetes
    minikube image build -t frontend:1.0 ./frontend
    kubectl apply -f k8s/frontend-k8s.yaml
    minikube service frontend -n ferreteria-cafetera --url    # o http://<ip minikube>:30081

Nota: el Service del frontend es NodePort 30081. El Gateway sigue siendo la única puerta a los
microservicios; el frontend solo le reenvía las peticiones.
