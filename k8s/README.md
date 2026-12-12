# Despliegue en Kubernetes

Aquí están los manifiestos para desplegar el sistema completo en un clúster de Kubernetes. Todo queda dentro del espacio de nombres `ferreteria-cafetera`. Desde afuera solo se puede entrar por la aplicación web, en el puerto 30081, y por el API Gateway, en el 30080. Los demás servicios y las bases de datos solo se pueden alcanzar desde dentro del clúster.

## Qué se despliega

| Componente | Objeto | Service | Réplicas |
|---|---|---|---|
| Aplicación web en React | Deployment | NodePort 30081 | 1 |
| API Gateway | Deployment | NodePort 30080 | De 1 a 4 con escalado automático |
| Inventario | Deployment | ClusterIP 8000 | De 1 a 3 con escalado automático |
| Proveedores | Deployment | ClusterIP 8000 | 1 |
| Catálogo | Deployment | ClusterIP 3000 | 1 |
| Compras y devoluciones | Deployment | ClusterIP 5000 | 1 |
| Notificaciones | Deployment | ClusterIP 3000 | 1 |
| Reportes | Deployment | ClusterIP 5000 | 1 |
| Cinco bases de datos MySQL | StatefulSet con volumen de 1 GB | Headless 3306 | 1 cada una |

## Archivos

| Archivo | Qué contiene |
|---|---|
| `00-namespace.yaml` | El espacio de nombres `ferreteria-cafetera` |
| `01-configmaps.yaml` | Un ConfigMap por servicio con las direcciones de los demás servicios y los datos de su base de datos |
| `secrets.env.example` | Las contraseñas, el token interno y las llaves que van en el Secret |
| `10-bases-de-datos.yaml` | Los cinco StatefulSet de MySQL con sus volúmenes y el script que crea las tablas de Catálogo |
| `20-gateway.yaml` a `26-reportes.yaml` | El Deployment y el Service de cada microservicio, y el escalado del Gateway y de Inventario |
| `27-frontend.yaml` | El Deployment y el Service de la aplicación web |
| `30-politicas-de-red.yaml` | Reglas para que cada base de datos solo acepte conexiones de su propio microservicio |

## Cómo funciona

**Redes.** Cada componente tiene un Service con el mismo nombre que usa en Docker Compose, por eso las direcciones internas no cambian. Inventario sigue llamando a `http://catalogo:3000` y el Gateway a `http://inventario:8000`, y Kubernetes resuelve esos nombres con su DNS interno. Solo la aplicación web y el Gateway son de tipo NodePort. El nginx de la aplicación web le pasa las peticiones de `/api` al Gateway por su nombre interno, así que el navegador nunca habla directamente con un microservicio. Las políticas de red hacen que, por ejemplo, la base de datos de Inventario solo reciba conexiones de los pods de Inventario.

**Configuración.** Las direcciones y los nombres de las bases de datos van en ConfigMaps. Las contraseñas, el token interno, la llave de Laravel y los datos del primer Administrador van en el Secret `ferreteria-secrets`, que se crea a partir de un archivo que nunca se sube a GitHub.

**Volúmenes.** Cada base de datos es un StatefulSet con un volumen persistente de 1 GB. Si el pod de MySQL se reinicia o se borra, la información sigue ahí. El script que crea las tablas de Catálogo se monta desde un ConfigMap y solo se ejecuta la primera vez.

**Escalado.** El Gateway y Inventario tienen un HorizontalPodAutoscaler. Cuando el uso de procesador de sus pods pasa del 60 por ciento, Kubernetes agrega réplicas, hasta 4 en el Gateway y 3 en Inventario, y las quita cuando baja la carga. El Gateway es el que más lo necesita, porque todas las peticiones pasan por él.

**Arranque.** Los servicios que tienen base de datos esperan a que MySQL acepte conexiones antes de arrancar. Además, cada pod tiene revisiones de salud: Kubernetes no le manda tráfico hasta que su ruta de salud responde, y lo reinicia si deja de responder.

## Requisitos

- Docker
- Minikube y kubectl
- Al menos 4 núcleos y 8 GB de memoria libres para Minikube

## Instalación paso a paso

Todos los comandos se ejecutan desde la raíz del repositorio. Estos son para Ubuntu.

**1. Crear el clúster.** Se usa un perfil propio llamado `ferreteria`, así no se toca ningún otro clúster que ya exista en Minikube:

```bash
minikube start -p ferreteria --cpus=4 --memory=8192 --container-runtime=docker --cni=calico
minikube profile ferreteria
minikube addons enable metrics-server
```

El complemento `metrics-server` es el que le da al escalado automático el uso de procesador de cada pod.

Se pide `--container-runtime=docker` porque las versiones nuevas de Minikube arrancan con containerd y con ese motor el `docker-env` del paso 2 no logra construir las imágenes. Calico se pide para que se apliquen las políticas de red, que se explican más abajo.

**2. Construir las imágenes dentro de Minikube.** Con `docker-env` la terminal usa el Docker de Minikube, así las imágenes quedan disponibles para el clúster sin subirlas a ningún registro:

```bash
eval $(minikube docker-env)
docker compose build
```

**3. Crear el espacio de nombres y el Secret.** Primero se copia el archivo de ejemplo. Con `-n` no se sobrescribe si ya existe:

```bash
cp -n k8s/secrets.env.example k8s/secrets.env
```

Luego se abre `k8s/secrets.env` y se llena con los mismos valores del `.env` de la raíz y del `gateway/.env`. Solo las variables de SMTP pueden quedar vacías. Si queda vacía la contraseña de root, las bases de datos no arrancan y se quedan reiniciándose. Con el archivo completo se crean el namespace y el Secret:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl create secret generic ferreteria-secrets -n ferreteria-cafetera --from-env-file=k8s/secrets.env
```

**4. Desplegar todo:**

```bash
kubectl apply -f k8s/
kubectl get pods -n ferreteria-cafetera -w
```

La primera vez tarda unos minutos, porque se descargan las imágenes de MySQL y cada base de datos se inicializa. Todo está listo cuando los trece pods aparecen en `Running` y con `1/1` en la columna `READY`.

**5. Abrir el sistema:**

```bash
minikube ip
```

Con esa IP, la aplicación web queda en `http://IP_DE_MINIKUBE:30081` y se entra con el Administrador del Secret. La API se puede probar directamente en `http://IP_DE_MINIKUBE:30080/api`, empezando por `POST /api/login`.

## Comprobar el despliegue

```bash
kubectl get all -n ferreteria-cafetera
kubectl get pvc -n ferreteria-cafetera
kubectl get hpa -n ferreteria-cafetera
kubectl logs deployment/gateway -n ferreteria-cafetera
```

Para ver el escalado en vivo, se dejan abiertas estas dos terminales mientras corre una prueba de Locust:

```bash
kubectl get hpa -n ferreteria-cafetera -w
kubectl get pods -n ferreteria-cafetera -l app=gateway -w
```

## Políticas de red

Las reglas de `30-politicas-de-red.yaml` hacen que cada base de datos solo acepte conexiones del pod de su servicio. Solo se aplican si el clúster usa un complemento de red que las soporte, por eso en el paso 1 se crea con Calico. Con el complemento que trae Minikube por defecto, el clúster funciona igual pero las reglas no se aplican.

## Actualizar y borrar

Después de un cambio en el código se vuelve a construir la imagen con el Docker de Minikube y se reinicia el Deployment:

```bash
eval $(minikube docker-env)
docker compose build inventario
kubectl rollout restart deployment/inventario -n ferreteria-cafetera
```

Para apagar el clúster sin perder los datos se usa `minikube stop -p ferreteria`, y para volver a prenderlo `minikube start -p ferreteria`. No hace falta volver a construir las imágenes ni aplicar los manifiestos.

Para borrar todo el despliegue, incluidos los volúmenes de las bases de datos:

```bash
kubectl delete namespace ferreteria-cafetera
```

## En Windows

Los pasos son los mismos en PowerShell, con dos diferencias. Para usar el Docker de Minikube se ejecuta `& minikube -p ferreteria docker-env --shell powershell | Invoke-Expression`. Además, si Minikube corre sobre Docker Desktop, los puertos 30080 y 30081 no se alcanzan directamente desde Windows, así que las direcciones se obtienen con `minikube service frontend -n ferreteria-cafetera --url` y `minikube service gateway -n ferreteria-cafetera --url`, dejando esas terminales abiertas.
