# 1) الصورة الأساسية: nginx مبني على Alpine (خفيف جدًا، حوالي 20 ميجا)
FROM nginx:alpine

# 2) ننسخ ملفات الموقع جوه المسار اللي nginx بيقدّم منه الملفات
COPY index.html style.css app.js /usr/share/nginx/html/

# 3) البورت اللي nginx بيسمع عليه جوه الـ container
EXPOSE 80

# ملاحظة: مفيش CMD مكتوب، لأن صورة nginx:alpine بتشغّل nginx في المقدمة تلقائيًا
