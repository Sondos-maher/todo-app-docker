# مهامي: مشروع Docker و Kubernetes

تطبيق ويب بسيط (قائمة مهام) بالعربي RTL، متبني على `nginx:alpine`، وبيتشغّل على Kubernetes بـ٣ نسخ.

---

## الفريق والتقسيم

- سندس ماهر: Docker، الـ Dockerfile، بناء الـ image، ورفعها على Docker Hub (`sondosmaher/todo-app:1.0`).
- شهد إبراهيم: Kubernetes، الـ `deployment.yaml`، تشغيل الـ٣ pods، والتأكد إنهم شغالين.

على GitHub، صاحبة الريبو تضيف التانية Collaborator من Settings ثم Collaborators، عشان الكوميتات تظهر باسم الاتنين.

---

## ١) اللي جوه المجلد

| الملف | بيعمل إيه |
|---|---|
| `index.html` | الصفحة نفسها |
| `style.css` | التصميم |
| `app.js` | منطق التطبيق (إضافة، أولوية، تعديل، مسح مع تراجع، بحث، فلتر، عدّاد، `localStorage`) |
| `Dockerfile` | بيبني الـ image من `nginx:alpine` وينسخ ملفات الموقع جواها |
| `deployment.yaml` | الـ Deployment (٣ replicas) + الـ Service (NodePort 30080) |
| `viva-notes.md` / `viva-notes.pdf` | الشرح اللي تراجع منه قبل المناقشة |
| `.gitignore` | الملفات اللي مش هتترفع على GitHub |

**التطبيق بيعمل إيه:** إضافة مهمة بأولوية (عادي / مهم / عاجل) بـ Enter، تعليمها كإنها خلصت، تعديلها في مكانها، مسحها مع زرار تراجع، بحث، فلتر (الكل / متبقّي / خلص)، عدّاد ونسبة تقدّم، وكل حاجة بتتحفظ في `localStorage` يعني بتفضل موجودة بعد الـ refresh.

---

## ٢) قبل ما تبدأ

1. **Docker Desktop** متسطّب وشغال (الأيقونة في الـ taskbar مش واقفة على "starting").
2. **Kubernetes** متفعّل جوه Docker Desktop:
   `Settings` → `Kubernetes` → علّم على `Enable Kubernetes` → `Apply & Restart`.
   أول مرة بياخد كام دقيقة.
3. افتح **PowerShell** وجرّب:
   ```powershell
   docker version
   kubectl version --client
   ```
   لو الاتنين طلعوا نسخة، تمام.

> **مهم:** كل الأوامر دي بتشتغل على جهازك انتي، من جوه مجلد المشروع.
> دلوقتي ادخلي المجلد:
> ```powershell
> cd C:\path\to\todo-app-docker
> ```

---

## ٣) الاسم على Docker Hub

الملفات جاهزة على اسم حسابك على Docker Hub: **sondosmaher**، يعني الـ image اسمها `sondosmaher/todo-app:1.0`.

الاسم مكتوب في مكانين بس، ولو غيّرتي اسم الحساب على Docker Hub لازم تبدّليه في المكانين دول:

1. في `deployment.yaml` → السطر `image: sondosmaher/todo-app:1.0`
2. في أوامر `docker tag` و `docker push` تحت.

---

## ٤) الأوامر بالترتيب (PowerShell)

### الخطوة ١: Build للـ image

```powershell
docker build -t todo-app:1.0 .
```

آخر سطر المفروض يقول `naming to docker.io/library/todo-app:1.0`.
(النقطة `.` في الآخر معناها "الـ Dockerfile اللي في المجلد الحالي".)

### الخطوة ٢: جرّبها محليًا قبل أي حاجة

```powershell
docker run -d -p 8080:80 --name todo-test todo-app:1.0
```

افتح المتصفح على `http://localhost:8080`. لو التطبيق ظهر وشغال، يبقى الـ image سليمة.
بعد ما تخلص:

```powershell
docker stop todo-test
docker rm todo-test
```

### الخطوة ٣: سجّل دخول على Docker Hub

```powershell
docker login
```
هيطلب منك `Username` و `Password`. لو فعّلت Two-Factor Authentication، الـ password هنا لازم يكون **Access Token** مش الباسورد العادي (من Docker Hub → `Account settings` → `Security` → `New Access Token`).

### الخطوة ٤: Tag للـ image باسمك

```powershell
docker tag todo-app:1.0 sondosmaher/todo-app:1.0
```

### الخطوة ٥: Push على Docker Hub

```powershell
docker push sondosmaher/todo-app:1.0
```

بعدها الـ image هتلاقيها على `https://hub.docker.com/r/sondosmaher/todo-app`.
**ملاحظة:** لو الـ repository لسه مش موجود، Docker Hub بينشئه تلقائيًا أول push.

### الخطوة ٦: شغّل التطبيق على Kubernetes

```powershell
kubectl apply -f deployment.yaml
```

المفروض تشوفي:
```
deployment.apps/todo-app created
service/todo-app-service created
```

### الخطوة ٧: اتأكد إن الـ ٣ Pods شغالين

```powershell
kubectl get pods
```

استني لحد ما تشوفي ٣ سطور، كل واحد فيهم `Running` و `READY 1/1`:
```
NAME                        READY   STATUS    RESTARTS   AGE
todo-app-6d8f9c7b5-2xk9p    1/1     Running   0          40s
todo-app-6d8f9c7b5-4mn2q    1/1     Running   0          40s
todo-app-6d8f9c7b5-7p1zt    1/1     Running   0          40s
```

لو لسه `ContainerCreating` استني ١٠ ثواني وجرّبي تاني. لو `ImagePullBackOff` شوفي قسم المشاكل تحت.

### الخطوة ٨: افتحي التطبيق في المتصفح

الـ Service معمول `NodePort 30080`، يعني:

```
http://localhost:30080
```

لو Docker Desktop مش مظبط الـ port على ويندوز، استخدمي الطريقة دي (وهي مضمونة أكتر):

```powershell
kubectl port-forward service/todo-app-service 8080:80
```

سيبها شغالة في الـ PowerShell، وافتحي `http://localhost:8080`.
(لإيقافها: `Ctrl + C`.)

### الخطوة ٩: أوامر مفيدة للعرض في المناقشة

```powershell
kubectl get deployments
kubectl get replicasets
kubectl get pods -o wide
kubectl get service todo-app-service
kubectl describe deployment todo-app
```

### الخطوة ١٠: المسح في الآخر

```powershell
kubectl delete -f deployment.yaml
docker rmi sondosmaher/todo-app:1.0 todo-app:1.0
```

---

## ٥) أوامر GitHub (بالترتيب)

اعملي repository جديد فاضي على GitHub باسم `todo-app-docker` (**من غير** README ولا .gitignore، عشان مفيش تعارض)، وبعدين:

```powershell
git init
git add .
git commit -m "Docker + Kubernetes todo app"
git branch -M main
git remote add origin https://github.com/Sondos-maher/todo-app-docker.git
git push -u origin main
```

لو طلب منك تسجيل دخول، استخدمي الـ browser أو Personal Access Token (الباسورد العادي مش شغال مع GitHub من 2021).

---

## ٦) لو حصلت مشكلة

| المشكلة | السبب وال حل |
|---|---|
| `Cannot connect to the Docker daemon` | Docker Desktop مش شغال. افتحيه واستني لحد ما يبقى `Engine running`. |
| `ImagePullBackOff` | الـ image مش مرفوعة، أو الاسم في `deployment.yaml` مش مطابق، أو الـ repo private. جرّبي `docker pull sondosmaher/todo-app:1.0` من جهازك. |
| `ErrImagePull` / `unauthorized` | الـ repository على Docker Hub private. خليها Public، أو اعملي `imagePullSecret`. |
| الـ Pods واقفة `Pending` | Kubernetes مش متفعّل في Docker Desktop، أو الـ resources أكتر من المتاح. |
| `port is already allocated` | البورت 30080 مستخدم. غيّري `nodePort` في `deployment.yaml` لأي رقم بين 30000 و 32767. |
| `localhost:30080` مش بيفتح | جرّبي `kubectl port-forward service/todo-app-service 8080:80` بدلها. |
| صفحة `403 Forbidden` من nginx | الملفات مش في `/usr/share/nginx/html`. راجعي سطر `COPY` في الـ Dockerfile. |
| التعديل مش ظاهر بعد `apply` | عملتي push لـ tag جديد؟ غيّري الـ tag (مثلاً `1.1`) وحدّثيه في الـ YAML، أو `kubectl rollout restart deployment/todo-app`. |

---

## ٧) حاجات مهمة تتقال في المناقشة

- التطبيق **static** (HTML/CSS/JS)، مفيش backend ولا database، عشان كده `nginx` كافي جدًا كـ web server.
- المهام بتتحفظ في **localStorage** بتاع المتصفح، يعني على جهاز الزائر نفسه، مش على السيرفر. وده السبب إن الـ ٣ Pods كلهم بيعرضوا نفس الصفحة ونفس النتيجة.
- الـ **image** هو الملف الثابت اللي بنيناه، والـ **container** هو نسخة شغالة منه.
- الـ **Deployment** بيدير الـ **ReplicaSet**، والـ ReplicaSet بيدير الـ **Pods**.
- الـ **Service** بيدّي عنوان ثابت للـ ٣ Pods، لأن الـ Pods بيتغيّروا و الـ IP بتاعهم بيتغيّر.
- الـ `readinessProbe` بيخلّي الـ Service ميبعتش ترافيك لـ Pod لسه مش جاهز.
