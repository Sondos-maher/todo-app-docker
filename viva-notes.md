# شرح المشروع للمناقشة

**مشروع: تطبيق "مهامي" على Docker و Kubernetes**

الفكرة في سطرين: بنينا تطبيق ويب بسيط (قائمة مهام) بملفات HTML/CSS/JS، وحطّيناه جوه Docker image مبني على `nginx:alpine`، ورفعنا الـ image على Docker Hub، وشغّلناه على Kubernetes بـ٣ نسخ (Pods) ورا Service واحد.

---

## الفريق والتقسيم

- سندس ماهر: Docker، الـ Dockerfile، بناء الـ image، ورفعها على Docker Hub (`sondosmaher/todo-app:1.0`).
- شهد إبراهيم: Kubernetes، الـ `deployment.yaml`، تشغيل الـ٣ pods، والتأكد إنهم شغالين.

---

## ١) يعني إيه Docker؟

Docker أداة بتخلّيك تحط التطبيق وكل اللي محتاجه (السيرفر، الإعدادات، الملفات) في **حزمة واحدة** بتشتغل بنفس الشكل على أي جهاز فيه Docker.

المشكلة اللي بيحلها: التطبيق اللي بيشتغل على جهازك ممكن ميعملش على جهاز زميلك، لأن نسخة الـ runtime أو إعدادات النظام مختلفة. الـ container بيشيل المشكلة دي، لأنه بيجيب معاه بيئته كاملة.

الفرق عن الـ Virtual Machine: الـ VM فيها نظام تشغيل كامل (تقيل، بياخد جيجابايتات)، أما الـ container بيشارك kernel بتاع النظام المضيف، فبيبقى خفيف وبيرتفع في ثواني.

---

## ٢) Image و Container: إيه الفرق؟

- **Image**: ملف ثابت (read-only) فيه التطبيق + بيئته. زي "الوصفة" أو "الكلاس" في البرمجة.
- **Container**: نسخة شغالة من الـ image. زي "الطبق الجاهز" أو "الأوبجكت".

من نفس الـ image تقدر تشغّل كذا container في نفس الوقت، وكل واحد فيهم منفصل عن التاني. في مشروعنا: نفس الـ image شغالة في ٣ Pods.

الأمر اللي بيوضّح الفرق:

```bash
docker images     # الـ images اللي على جهازك
docker ps         # الـ containers الشغالة دلوقتي
```

---

## ٣) ليه `nginx:alpine`؟

- تطبيقنا **static**: ملفات HTML و CSS و JS بس، مفيش backend ولا database. فمحتاجين web server بسيط يقدّم الملفات دي، وده بالظبط شغل nginx.
- **alpine** نسخة Linux صغيرة جدًا، فحجم الـ image النهائي صغير (عشرات الميجا بدل مئات)، وده بيخلي الـ push والـ pull أسرع.
- الصورة الرسمية على Docker Hub، يعني محدّثة وآمنة أكتر من صورة نعملها بإيدينا.
- مش محتاجين نكتب `CMD`: صورة nginx بتشغّل السيرفر في المقدمة تلقائيًا، وده شرط الـ container (لازم فيه عملية شغالة، وإلا بيقف).

---

## ٤) الـ Dockerfile سطر بسطر

```dockerfile
FROM nginx:alpine
COPY index.html style.css app.js /usr/share/nginx/html/
EXPOSE 80
```

| السطر | بيعمل إيه |
|---|---|
| `FROM nginx:alpine` | بيبدأ من الصورة الأساسية: nginx مبني على Alpine. كل سطر بعده بيتبني فوقها. |
| `COPY ... /usr/share/nginx/html/` | بينسخ ملفات الموقع جوه المسار اللي nginx بيدوّر فيه على الملفات اللي هيقدّمها. لو الملفات اتحطت في مكان تاني، nginx هيرجّع 403 أو صفحة افتراضية. |
| `EXPOSE 80` | توثيق إن الـ container بيسمع على بورت 80. ملاحظة مهمة: `EXPOSE` مش بيفتح البورت فعليًا. الفتح بيحصل بـ `-p` في `docker run` أو عن طريق الـ Service في Kubernetes. |

### أوامر Docker اللي استخدمناها

| الأمر | وظيفته |
|---|---|
| `docker build -t todo-app:1.0 .` | يبني الـ image من الـ Dockerfile في المجلد الحالي، ويسميه `todo-app` بإصدار `1.0` |
| `docker run -d -p 8080:80 --name todo-test todo-app:1.0` | يشغّل container من الـ image، ويوصّل بورت 8080 على جهازك ببورت 80 جوه الـ container |
| `docker tag todo-app:1.0 sondosmaher/todo-app:1.0` | يعمل اسم تاني للـ image بالشكل اللي Docker Hub بيطلبه (`username/repo:tag`) |
| `docker login` | تسجيل دخول على Docker Hub قبل الـ push |
| `docker push sondosmaher/todo-app:1.0` | يرفع الـ image على Docker Hub عشان الـ cluster يقدر يسحبها |
| `docker stop` / `docker rm` | يوقف أو يمسح الـ container |

---

## ٥) يعني إيه Kubernetes؟

Kubernetes نظام لإدارة الـ containers: بيشغّلها، بيراقبها، ولو واحدة وقعت بيرجّعها، وبيوزّع الترافيك بينهم.

الفرق العملي: `docker run` بيشغّل container على جهاز واحد وبس. Kubernetes بيشغّل نسخ كتير على أجهزة كتير، وبيديرها لوحده.

### التسلسل الهرمي: Deployment ثم ReplicaSet ثم Pod

- **Pod**: أصغر وحدة في Kubernetes. جواه container واحد (أو أكتر) وبيشاركوا نفس الشبكة. عندنا ٣ Pods، كل واحد فيهم فيه container شغال عليه التطبيق.
- **ReplicaSet**: مسؤوله إن العدد المطلوب من الـ Pods يفضل موجود. لو Pod وقع، بيعمل واحد جديد مكانه.
- **Deployment**: الطبقة اللي فوق؛ بتدير الـ ReplicaSet وبتخليك تعمل تحديث للإصدار (rollout) وترجع للإصدار القديم (rollback) من غير توقف.

العلاقة: الـ Deployment بيعمل ReplicaSet، والـ ReplicaSet بيعمل الـ Pods.

عشان كده في الـ YAML عندنا `replicas: 3` جوه الـ Deployment، ومعناها إننا عايزين ٣ Pods دايمًا، والـ ReplicaSet هو اللي بينفّذ.

### الـ Service

كل Pod له IP خاص، وده IP بيتغيّر كل ما الـ Pod يتعمل من جديد. فمش ينفع نفتح التطبيق على IP بتاع Pod.

الـ **Service** بيدّي عنوان ثابت (اسم DNS + IP) ويوزّع الطلبات على الـ Pods اللي مطابقة للـ `selector`. عندنا:

```yaml
selector:
  app: todo-app
```

يعني أي Pod عليه label اسمه `app: todo-app` هيبقى ضمن الـ Service.

### الفرق بين الأنواع

| النوع | بيتفتح من فين |
|---|---|
| `ClusterIP` (الافتراضي) | من جوه الـ cluster بس |
| `NodePort` | من برّه عن طريق بورت على كل node (عندنا 30080) |
| `LoadBalancer` | IP خارجي من cloud provider |

في الـ Service بتاعنا تلات أرقام بورت، وكل واحد ليه معنى:

- `port: 80` هو البورت اللي الـ Service نفسه بيسمع عليه جوه الـ cluster.
- `targetPort: 80` هو البورت اللي بيتبعت عليه الترافيك جوه الـ Pod (نفس بورت الـ container).
- `nodePort: 30080` هو البورت اللي بتفتح بيه التطبيق من برّه (`localhost:30080` مع Docker Desktop).

### الـ requests و limits

```yaml
resources:
  requests:
    cpu: "100m"
    memory: "64Mi"
  limits:
    cpu: "250m"
    memory: "128Mi"
```

- `requests`: أقل موارد الـ Pod محتاجها. الـ scheduler بيستخدمها عشان يلاقي node فيها مكان.
- `limits`: أقصى حاجة مسموح بيها. لو الـ container عدّى الـ memory limit بيتقتل ويعيد التشغيل (OOMKilled).
- `100m` يعني 0.1 من الـ CPU core (الوحدة `m` = milli).

### الـ probes

- `readinessProbe`: بيتأكد إن التطبيق جاهز يستقبل ترافيك. لو مش جاهز، الـ Service بيشيله من التوزيع من غير ما يقتله.
- `livenessProbe`: بيتأكد إن التطبيق لسه حي. لو فشل، Kubernetes بيعيد تشغيل الـ container.

الاتنين عندنا `httpGet` على `/` بورت 80، يعني بيطلب الصفحة، ولو ردّ بـ 200 يبقى تمام.

---

## ٦) التطبيق نفسه (الجزء اللي بيسألوا عليه في الويب)

- **static بالكامل**: مفيش سيرفر ولا API. المتصفح بيحمّل `index.html` و `style.css` و `app.js` من nginx وخلاص.
- **التخزين**: `localStorage` في المتصفح. يعني المهام محفوظة على جهاز الزائر نفسه، مش على السيرفر.
- **ليه ده مهم في المناقشة؟** لأن الـ ٣ Pods كلهم بيقدّموا نفس الملفات، فأي واحد يرد على الطلب النتيجة واحدة. مفيش حاجة محتاجة تتزامن بين الـ Pods، وده اللي بيخلي التطبيق مناسب لـ replicas متعددة من غير database.
- **الأمان في العرض**: نص المهمة بيتعرض بـ `textContent` مش `innerHTML`، عشان لو حد كتب HTML جوه المهمة تتعرض كنص عادي ومتنفذش.
- **الوظايف**: إضافة بأولوية، تعليم كمكتمل، تعديل في المكان (Enter يحفظ / Esc يلغي)، مسح مع زرار تراجع، بحث، فلتر، عدّاد، وشريط تقدّم.

---

## ٧) أسئلة محتملة وإجابات قصيرة

1. **إيه الفرق بين image و container؟**
   الـ image ملف ثابت فيه التطبيق وبيئته، والـ container نسخة شغالة منه. من نفس الـ image تقدر تشغّل كذا container.

2. **ليه استخدمت nginx ومش Node.js أو Apache؟**
   التطبيق static مفيش فيه logic على السيرفر، فمش محتاج runtime زي Node. nginx بيقدّم الملفات الثابتة بكفاءة وبحجم صغير، و`alpine` بتخلي الـ image أصغر.

3. **لو مسحت Pod، هيحصل إيه؟**
   الـ ReplicaSet بيلاحظ إن العدد قل عن ٣، فيعمل Pod جديد مكانه تلقائيًا في ثواني. جرّب `kubectl delete pod` مع اسم أي Pod من اللي طالعين في `kubectl get pods`، وبعدها `kubectl get pods` تاني.

4. **ليه ٣ replicas بالتحديد؟**
   ده المطلوب في المشروع، وعمليًا معناها إن التطبيق بيفضل شغال لو Pod وقع، والترافيك بيتوزّع على أكتر من نسخة. في الإنتاج العدد بيتحدد حسب الحمل.

5. **إيه وظيفة الـ Service؟**
   يدّي عنوان ثابت للـ Pods ويوزّع الترافيك عليهم، لأن IP بتاع الـ Pod بيتغيّر كل ما يتعمل من جديد.

6. **إيه الفرق بين ClusterIP و NodePort؟**
   ClusterIP بيتفتح من جوه الـ cluster بس، NodePort بيفتح بورت على كل node عشان توصلك من برّه. عندنا NodePort 30080.

7. **الـ image بتوصل للـ cluster إزاي؟**
   Kubernetes بيسحبها من الـ registry المكتوب في `image:` عن طريق الـ kubelet على الـ node. عشان كده لازم الـ image تكون مرفوعة على Docker Hub (أو registry تاني) ومتاحة.

8. **لو الـ image مش موجودة أو الـ repo private، يحصل إيه؟**
   الـ Pod بيفضل في حالة `ImagePullBackOff` أو `ErrImagePull`. الحل: التأكد من الاسم والـ tag، وخلي الـ repo public، أو استخدم `imagePullSecret`.

9. **ليه مفيش `CMD` في الـ Dockerfile؟**
   لأن صورة `nginx:alpine` فيها `CMD` جاهز بيشغّل nginx في المقدمة. لو حطينا `CMD` بتاعنا ممكن نكسر تشغيل السيرفر من غير داعي.

10. **إزاي تعمل تحديث للتطبيق بعد تعديل الكود؟**
    `docker build` بـ tag جديد (مثلاً `1.1`)، وبعدها `push`، وبعدها تعديل الـ tag في `deployment.yaml`، وبعدها `kubectl apply -f deployment.yaml`. الـ Deployment بيعمل rolling update من غير توقف.

11. **إيه فايدة `EXPOSE`؟**
    توثيق إن الـ container بيسمع على البورت ده. مش بيفتح البورت فعليًا؛ الفتح بيحصل بـ `-p` في `docker run` أو عن طريق الـ Service.

12. **البيانات بتاعت المهام بتتحفظ فين؟ ولو فتحت التطبيق من Pod تاني؟**
    في `localStorage` بتاع المتصفح على جهاز المستخدم. الـ Pods ملهمش علاقة بالبيانات، فأي Pod بيرد، نفس المهام هتظهر لأنها على المتصفح مش على السيرفر.

---

## ٨) أوامر سريعة للمناقشة (لو طلبوا تشوفها لايف)

```powershell
docker build -t todo-app:1.0 .
docker tag todo-app:1.0 sondosmaher/todo-app:1.0
docker push sondosmaher/todo-app:1.0

kubectl apply -f deployment.yaml
kubectl get pods
kubectl get deployments
kubectl get service todo-app-service
kubectl port-forward service/todo-app-service 8080:80

kubectl delete -f deployment.yaml
```

---

## ٩) ملاحظات أخيرة

الـ build والـ push والـ apply بيتنفذوا على جهازك (Docker Desktop)، والـ ٣ Pods بتشتغل على Kubernetes المحلي. التطبيق مفيش فيه backend ولا database، فمفيش أي بيانات على السيرفر.
