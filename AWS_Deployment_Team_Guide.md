# دليل تقسيم وتنفيذ مشروع FoodLoop على AWS (لفريق من 6 أشخاص)

> **ملف إرشادي عملي خطوة بخطوة للمبتدئين** — مقسّم بالتساوي على **6 أعضاء**، متوافق 100% مع متطلبات مادة **Cloud Computing (AASTMT)** ومع المعمارية في [FoodLoop_AWS_Architecture.drawio](FoodLoop_AWS_Architecture.drawio).

---

## ⚠️ قواعد ذهبية قبل ما أي حد يبدأ (اقرأوها كلكم أولاً!)

1. **وحّدوا الـ AWS Region كلكم:** اختاروا نفس الـ Region من أعلى يمين الـ AWS Console — **يُفضّل `us-east-1` (N. Virginia)** لأن `CloudFront WAF` أصلاً بيتعمل في `us-east-1`، وكده كلكم هتشتغلوا في نفس المكان بدون لخبطة.
2. **اعملوا جروب مشترك (WhatsApp / Discord) لنقل الـ IDs:** كل واحد لما يخلص خطوة بيبعت الـ IDs اللي عملها في الجدول اللي تحت عشان اللي بعده يكمل.
3. **ممنوع فتح أي S3 Bucket كـ Public:** الشرط الأحمر في المتطلبات بيقول إن كل الـ S3 Buckets لازم تبقى Private وتتعرض فقط من خلال CloudFront عليه WAF.
4. **التقييم فردي (Section 8):** كل واحد هينفذ دوره، بس في آخر الملف فيه **ملخص أسئلة المناقشة** لازم الـ 6 يقرأوه عشان أي حد يقدر يجاوب على أي جزء في المشروع.

---

## خريطة التنفيذ بالتوازي (الـ 4 موجات — مين يبدأ إمتى؟)

> مش لازم تستنوا بعض بالدور واحد ورا التاني! لأن `S3` و`ECR` و`SageMaker` و`Lambda` مش جوه الـ VPC، **5 من الـ 6 أشخاص يقدروا يشتغلوا بالتوازي من الدقيقة 0**، وتخلصوا الرفع كله في **4 موجات سريعة** (يُفضّل تقعدوا كلكم في مكالمة واحدة وتبعتوا الـ IDs أول بأول في الجدول تحت):

### الموجة 1 (الدقيقة 0 — 5 أشخاص شغالين في نفس الوقت!)
- **الشخص 1:** يعمل الـ **VPC + Subnets + NAT + S3 Endpoint + Security Groups** *(بياخد ~15 دقيقة)*.
- **الشخص 2 (الجزء الأول):** يعمل الـ **3 S3 Buckets** و**CloudWatch Log Group** فورًا (~3 دقائق) ويبعت اسم الـ ML Bucket للشخص 3 والـ Frontend Bucket للشخص 5.
- **الشخص 3 (مستقل 100%):** أول ما يستلم اسم الـ ML Bucket من الشخص 2، يرفع `model.tar.gz` ويعمل **SageMaker Endpoint + AWS Lambda** بالكامل بدون ما يستنى أي حد تاني.
- **الشخص 4 (الجزء الأول):** يعمل **ECR Repository** ويبني ويرفع الـ **Docker Image** من جهازه (لا يحتاج يستنى الـ VPC).
- **الشخص 5 (الجزء الأول):** يعمل `npm run build` للـ Frontend ويرفع `dist/` على الـ Frontend S3 Bucket أول ما الشخص 2 يعمله.

### الموجة 2 (بعد ما الشخص 1 يخلص الـ VPC — ~بعد 15 دقيقة)
التلاتة دول يشتغلوا **بالتوازي في نفس الوقت**:
- **الشخص 2 (الجزء الثاني):** يعمل **RDS PostgreSQL** (جوه Private DB Subnets) + **Secrets Manager**.
- **الشخص 4 (الجزء الثاني):** يعمل **ECS Cluster on EC2** (جوه Private App Subnets) + الـ IAM Roles.
- **الشخص 5 (الجزء الثاني):** يعمل **Target Group + ALB** (جوه Public Subnets) ويبعتهم للشخص 4.

### الموجة 3 (الربط والتشغيل — بعد جاهزية RDS وLambda وALB)
- **الشخص 4:** يعمل **Task Definition** (بيحط فيه `Secret ARN` من 2 و`Lambda ARN` من 3) ويشغّل **ECS Service** (على `Target Group` من 5) + يشغّل الـ **Seed** مرة واحدة.
- **الشخص 5:** يعمل **CloudFront Distribution** بالـ 3 Origins (`/*`, `/donations/*`, `/api/*`) ويبعت رابط CloudFront للشخص 4 (عشان يحدّث `CORS_ORIGINS` و`CLOUDFRONT_DOMAIN`)، وبعدها يقفل `ALB-SG` على CloudFront.

### الموجة 4 (الحماية النهائية والاختبار — الشخص 6)
- **الشخص 6** (ممكن يساعد الشخص 1 أو 2 في الأول أو يجهز ملف التوثيق): أول ما `ALB` و`CloudFront` يجهزوا، يعمل الـ **2 WAF Web ACLs** (على CloudFront وALB)، ويعمل تجربة الـ **`403 Block`**، والاختبار الشامل، وياخد الـ Screenshots للتسليم.

### ملخص سريع: مين بيستنى مين بالظبط؟

| العضو | يقدر يبدأ فورًا (الدقيقة 0) | بيستنى مين عشان يكمل؟ |
|---|---|---|
| **الشخص 1** | كل شغله (VPC + Subnets + SGs) | مش بيستنى حد |
| **الشخص 2** | الـ 3 S3 Buckets + CloudWatch Log Group | RDS وSecrets بيستنوا **الشخص 1** |
| **الشخص 3** | يجهز ملف `model.tar.gz` و`lambda_function.py` | بيستنى دقيقتين بس لـ S3 ML Bucket من **الشخص 2**، وبعدها مستقل 100% |
| **الشخص 4** | Docker Build + ECR Push | ECS Cluster بيستنى **1**؛ تشغيل الـ Service بيستنى **2 و3 و5** |
| **الشخص 5** | Build Frontend (ويرفعه بعد S3 من 2) | ALB بيستنى **1**؛ CloudFront بيستنى S3 من **2** + ALB من نفسه |
| **الشخص 6** | تجهيز التوثيق وقواعد WAF والاختبار | ربط WAF والاختبار الشامل بيستنوا **4 و5** |

---

## جدول تسليم القيم المشتركة بين الفريق (املوه أول بأول)

| القيمة | المسؤول عن إنشائها | القيمة الفعلية (اكتبوها هنا) |
|---|---|---|
| AWS Region | الكل | `us-east-1` |
| VPC ID (`foodloop-vpc`) | الشخص 1 | `vpc-____________` |
| Public Subnets (2 AZs) | الشخص 1 | `subnet-____`, `subnet-____` |
| Private App Subnets (2 AZs) | الشخص 1 | `subnet-____`, `subnet-____` |
| Private DB Subnets (2 AZs) | الشخص 1 | `subnet-____`, `subnet-____` |
| `ALB-SG` / `ECS-SG` / `RDS-SG` | الشخص 1 | `sg-____` / `sg-____` / `sg-____` |
| S3 Frontend Bucket | الشخص 2 | `foodloop-frontend-____` |
| S3 Images Bucket | الشخص 2 | `foodloop-images-____` |
| S3 ML Models Bucket | الشخص 2 | `foodloop-ml-models-____` |
| RDS Endpoint | الشخص 2 | `foodloop-db.____.rds.amazonaws.com` |
| Secrets Manager ARN | الشخص 2 | `arn:aws:secretsmanager:____` |
| SageMaker Endpoint Name | الشخص 3 | `foodloop-distribution-endpoint` |
| Lambda Function Name & ARN | الشخص 3 | `foodloop-predict` / `arn:aws:lambda:____` |
| ECR Repository URI | الشخص 4 | `____.dkr.ecr.us-east-1.amazonaws.com/foodloop-backend` |
| Target Group ARN & ALB DNS | الشخص 5 | `arn:aws:elasticloadbalancing:____` / `____.elb.amazonaws.com` |
| Secret Header (`X-Origin-Verify`) | الشخص 5 | `(كلمة سر عشوائية طويلة)` |
| CloudFront Domain URL | الشخص 5 | `https://____.cloudfront.net` |

---

# دور الشخص 1: الشبكة والـ Security Groups (VPC & Networking)
**الخدمات المسؤولة منه:** Amazon VPC، Subnets، Internet Gateway، NAT Gateway، S3 Gateway VPC Endpoint، Route Tables، Security Groups.

### الخطوات التفصيلية في AWS Console:

#### الخطوة 1.1: إنشاء الـ VPC والشبكة بالكامل (بضغطة واحدة منظمة)
1. افتح خدمة **VPC** من شريط البحث في AWS Console.
2. اضغط **Create VPC**.
3. اختار **VPC and more** (ده أسهل بكتير للمبتدئين وبيعمل الـ Route Tables والـ IGW تلقائيًا!).
4. املا البيانات دي بالظبط:
   - **Name tag auto-generation:** `foodloop`
   - **IPv4 CIDR block:** `10.0.0.0/16`
   - **Number of Availability Zones (AZs):** `2`
   - **Number of public subnets:** `2`
   - **Number of private subnets:** `4` *(اتنين منهم هنستخدمهم للـ App/ECS واتنين للـ DB/RDS)*
   - **NAT gateways ($):** اختار **`In 1 AZ`** *(عشان نوفر الرصيد وما ندفعش مرتين)*.
   - **VPC endpoints:** اختار **`S3 Gateway`** *(ده مجاني 100% وبيخلّي الـ Backend يكلم S3 في شبكة AWS الخاصة)*.
   - **DNS options:** سيب الاتنين مفعّلين (`Enable DNS hostnames` + `Enable DNS resolution`).
5. اضغط **Create VPC** واستنى دقيقة لحد ما يخلص.
6. افتح **Subnets** من القائمة الشمال، وسمّي الـ 4 Private Subnets بأسماء واضحة (اضغط على علامة القلم جنب الاسم):
   - أول 2 (واحد في `az1` وواحد في `az2`): `foodloop-private-app-1` و `foodloop-private-app-2`
   - تاني 2 (واحد في `az1` وواحد في `az2`): `foodloop-private-db-1` و `foodloop-private-db-2`

#### الخطوة 1.2: التحقق من الـ Route Tables (مهم للمناقشة!)
1. افتح **Route tables** من القائمة الشمال واتأكد إن:
   - الـ **Public Route Table** (المربوط بالـ Public Subnets) فيه Route: `0.0.0.0/0` → `igw-xxxx` (Internet Gateway).
   - الـ **Private Route Tables** (المربوطة بالـ Private Subnets) فيها Route: `0.0.0.0/0` → `nat-xxxx` (NAT Gateway) + Route لـ S3 Prefix List (`pl-xxxx`) → `vpce-xxxx` (S3 Gateway Endpoint).

#### الخطوة 1.3: إنشاء الـ 3 Security Groups (مبدأ أقل صلاحية Least Privilege)
من قائمة VPC الشمال، افتح **Security groups** واضغط **Create security group** 3 مرات:

1. **`ALB-SG`**
   - **Description:** `Allow web traffic to FoodLoop ALB`
   - **VPC:** `foodloop-vpc`
   - **Inbound rules (مؤقتًا وقت الاختبار):**
     - `HTTP` (port `80`) — Source: `0.0.0.0/0` *(الشخص 5 هيقفله لاحقًا على CloudFront Prefix List فقط بعد ما يجهز CloudFront)*.
     - `HTTPS` (port `443`) — Source: `0.0.0.0/0` *(لو هتستخدم HTTPS على ALB)*.
   - **Outbound rules:** سيب الافتراضي (`All traffic` → `0.0.0.0/0`).

2. **`ECS-SG`**
   - **Description:** `Allow port 3000 from ALB only`
   - **VPC:** `foodloop-vpc`
   - **Inbound rules:**
     - **Type:** `Custom TCP` | **Port range:** `3000` | **Source:** اختار **`ALB-SG`** *(ممنوع تحط `0.0.0.0/0`!)*.
   - **Outbound rules:** سيب الافتراضي (`All traffic` → `0.0.0.0/0`) عشان يقدر يوصل لـ RDS وS3 وECR وLambda.

3. **`RDS-SG`**
   - **Description:** `Allow PostgreSQL 5432 from ECS only`
   - **VPC:** `foodloop-vpc`
   - **Inbound rules:**
     - **Type:** `PostgreSQL` (port `5432`) | **Source:** اختار **`ECS-SG`** *(ممنوع تحط `0.0.0.0/0`!)*.
   - **Outbound rules:** سيب الافتراضي.

✅ **مخرجات الشخص 1:** ابعت للفريق في الجدول: `VPC ID`، الـ `6 Subnet IDs`، والـ `3 Security Group IDs`.

---

# دور الشخص 2: التخزين وقاعدة البيانات والأسرار (S3 + RDS + Secrets)
**الخدمات المسؤولة منه:** Amazon S3 (3 Buckets)، Amazon RDS PostgreSQL، AWS Secrets Manager، CloudWatch Log Group.
**يبدأ بعد:** الشخص 1.

### الخطوات التفصيلية في AWS Console:

#### الخطوة 2.1: إنشاء الـ 3 Private S3 Buckets
افتح خدمة **S3** واضغط **Create bucket** 3 مرات (استبدل `xxxx` بأرقام عشوائية لأن اسم الـ Bucket لازم يكون فريد على مستوى العالم):
1. `foodloop-frontend-xxxx` (للـ React SPA)
2. `foodloop-images-xxxx` (لصور التبرعات)
3. `foodloop-ml-models-xxxx` (لموديل الـ ML)

في الـ 3 مرات، تأكد من الإعدادات دي:
- **AWS Region:** نفس Region الفريق (`us-east-1`).
- **Block Public Access settings:** سيب **✅ Block all public access** متعلّم عليها (ممنوع تتشال!).
- باقي الإعدادات سيبها افتراضية واضغط **Create bucket**.
- **بعت اسم `foodloop-ml-models-xxxx` فورًا للشخص 3** عشان يبدأ يرفع الموديل!

#### الخطوة 2.2: إنشاء DB Subnet Group ثم قاعدة البيانات RDS PostgreSQL
1. افتح خدمة **RDS** → من القائمة الشمال اختار **Subnet groups** → اضغط **Create DB subnet group**:
   - **Name:** `foodloop-db-subnet-group`
   - **Description:** `Private DB subnets for FoodLoop`
   - **VPC:** `foodloop-vpc`
   - **Availability Zones:** اختار الـ 2 AZs.
   - **Subnets:** اختار الـ 2 subnets بتوع الـ DB فقط (`foodloop-private-db-1`, `foodloop-private-db-2`).
   - اضغط **Create**.
2. من القائمة الشمال اختار **Databases** → اضغط **Create database**:
   - **Engine type:** `PostgreSQL`
   - **Templates:** اختار **`Free tier`** *(أو `Sandbox` — مهم جدًا لتقليل التكلفة)*.
   - **DB instance identifier:** `foodloop-db`
   - **Master username:** `foodloopadmin`
   - **Master password:** اكتب باسورد قوية بدون رموز تلخبط الـ URL (مثلاً حروف وأرقام فقط زي `FoodLoopDb2026Pass`) واحفظها!
   - **DB instance class:** `db.t3.micro` (أو `db.t4g.micro` في الـ Free Tier).
   - **Connectivity:**
     - **VPC:** `foodloop-vpc`
     - **DB subnet group:** `foodloop-db-subnet-group`
     - **Public access:** **`No`** *(إجباري!)*.
     - **VPC security group:** Choose existing → اختار **`RDS-SG`** وشيل `default`.
   - افتح **Additional configuration** تحت:
     - **Initial database name:** `foodloop` *(مهم جدًا تكتبها عشان ما تحتاجش تعمل `CREATE DATABASE` يدويًا!)*.
   - اضغط **Create database** واستنى ~5 دقائق لحد ما الحالة تبقى `Available`، ثم انسخ الـ **Endpoint** (شكله: `foodloop-db.xxxx.us-east-1.rds.amazonaws.com`).

#### الخطوة 2.3: حفظ الأسرار في AWS Secrets Manager
1. افتح خدمة **Secrets Manager** → اضغط **Store a new secret**:
   - **Secret type:** `Other type of secret`
   - أضف الـ Key/Value pairs دول:
     - Key: `DATABASE_URL` | Value: `postgresql://foodloopadmin:FoodLoopDb2026Pass@<RDS_ENDPOINT>:5432/foodloop?schema=public&sslmode=require` *(لو ظهرت مشكلة SSL مع Prisma لاحقًا جرب بدون `&sslmode=require` أو مع `?schema=public&sslmode=no-verify`)*.
     - Key: `JWT_SECRET` | Value: أي سلسلة عشوائية طويلة (مثلاً 40 حرف ورقم).
   - **Secret name:** `foodloop/backend/secrets`
   - اضغط **Next** → **Next** → **Store**.
   - افتح الـ Secret بعد الإنشاء وانسخ الـ **Secret ARN**.

#### الخطوة 2.4: إنشاء CloudWatch Log Group للـ Backend
1. افتح خدمة **CloudWatch** → من القائمة الشمال **Logs → Log groups** → **Create log group**:
   - **Log group name:** `/ecs/foodloop-backend`
   - **Retention setting:** `7 days` (لتقليل التكلفة).

✅ **مخرجات الشخص 2:** ابعت للفريق: أسماء الـ 3 S3 Buckets، الـ `RDS Endpoint`، الـ `Secret ARN`، واسم الـ Log Group (`/ecs/foodloop-backend`).

---

# دور الشخص 3: الذكاء الاصطناعي والـ Serverless (SageMaker + Lambda)
**الخدمات المسؤولة منه:** S3 Model Artifact، Amazon SageMaker Endpoint، AWS Lambda + IAM Execution Role.
**يبدأ بعد:** الشخص 2 يعمل الـ ML S3 Bucket (لا يحتاج يستنى VPC أو RDS لأن Lambda وSageMaker خارج الـ VPC!).

### الخطوات التفصيلية:

#### الخطوة 3.1: رفع `model.tar.gz` على S3
1. افتح الـ Bucket بتاع الموديل (`foodloop-ml-models-xxxx`) في خدمة **S3**.
2. اضغط **Create folder** وسمّيه `models`.
3. افتح فولدر `models` → اضغط **Upload** → ارفع ملف `ml/model.tar.gz` من المشروع.
4. انسخ الـ **S3 URI** (شكله: `s3://foodloop-ml-models-xxxx/models/model.tar.gz`).

#### الخطوة 3.2: نشر الـ SageMaker Endpoint
> **ملاحظة مهمة جدًا:** ملف الموديل متدرب بـ **`scikit-learn==1.6.1`** (موجود في `ml/code/requirements.txt`)، فلازم نستخدم حاوية SageMaker SKLearn أو Serverless Inference متوافقة. أسهل طريقة للمبتدئين هي تشغيل كود Python صغير جوه **SageMaker Studio / Notebook Instance** (أو من جهازك بـ AWS CLI):

1. افتح خدمة **Amazon SageMaker** → من القائمة الشمال **Notebook instances** → **Create notebook instance**:
   - **Name:** `foodloop-deploy-nb`
   - **Instance type:** `ml.t3.medium`
   - **IAM role:** Create a new role → السماح بالوصول لأي S3 bucket (أو اختار `foodloop-ml-models-xxxx`).
   - استنى لحد ما يبقى `InService` واضغط **Open JupyterLab** → افتح **Terminal** أو **Notebook (conda_python3)** وشغّل الكود ده:

```python
import sagemaker
from sagemaker.sklearn.model import SKLearnModel
from sagemaker.serverless import ServerlessInferenceConfig

role = sagemaker.get_execution_role()
model_s3_uri = "s3://foodloop-ml-models-xxxx/models/model.tar.gz"  # غيّر اسم الـ Bucket هنا!

# تنبيه: framework_version="1.2-1" هي الأحدث في حاويات SKLearn الجاهزة،
# وملف code/requirements.txt داخل model.tar.gz هيثبت scikit-learn==1.6.1 تلقائيًا عند التشغيل.
model = SKLearnModel(
    model_data=model_s3_uri,
    role=role,
    entry_point="inference.py",
    framework_version="1.2-1",
    py_version="py3",
)

# Serverless Inference: أوفر بكتير جدًا (بتدفع بس وقت التوقع مش 24 ساعة!)
serverless_config = ServerlessInferenceConfig(
    memory_size_in_mb=2048,
    max_concurrency=5,
)

predictor = model.deploy(
    endpoint_name="foodloop-distribution-endpoint",
    serverless_inference_config=serverless_config,
)
print("Deployed endpoint:", predictor.endpoint_name)
```

2. اختبر الـ Endpoint مباشرة من نفس النوتبوك:
```python
import json, boto3
rt = boto3.client("sagemaker-runtime")
sample = {
    "quantity": 120,
    "freshness_share": 0.5,
    "days_to_expiry": 3,
    "item_shelf_life_days": 6,
    "item_value_per_unit": 2.8,
    "item_category": "bakery",
    "item_storage": "ambient",
    "donor_donor_type": "grocery_partner",
}
res = rt.invoke_endpoint(
    EndpointName="foodloop-distribution-endpoint",
    ContentType="application/json",
    Accept="application/json",
    Body=json.dumps(sample),
)
print(res["Body"].read().decode())
# لازم يطبع: {"predicted_distribution_pct": 6.07, "priority": "urgent"}
```
3. **تنبيه توفير الرصيد:** بعد ما الـ Endpoint يشتغل ويديك النتيجة الصح، اعمل **Stop** أو **Delete** للـ Notebook Instance `foodloop-deploy-nb` (الـ Endpoint هيفضل شغال عادي لوحده!).

#### الخطوة 3.3: إنشاء دالة AWS Lambda (Python) وربطها بـ SageMaker
1. افتح خدمة **AWS Lambda** → اضغط **Create function**:
   - **Author from scratch**
   - **Function name:** `foodloop-predict`
   - **Runtime:** `Python 3.12`
   - **Execution role:** `Create a new role with basic Lambda permissions`
   - اضغط **Create function**.
2. في تاب **Code**، انسخ الكود الكامل من ملف [ml/lambda_function.py](ml/lambda_function.py) وحطه في `lambda_function.py`، واضغط **Deploy**.
3. في تاب **Configuration → General configuration**:
   - عدّل الـ **Timeout** من `3 sec` إلى **`30 sec`** *(مهم جدًا عشان الـ Cold Start بتاع Serverless SageMaker!)*.
4. في تاب **Configuration → Environment variables**:
   - أضف: Key: `SAGEMAKER_ENDPOINT` | Value: `foodloop-distribution-endpoint`.
5. في تاب **Configuration → Permissions**:
   - اضغط على اسم الـ **Role name** (هيفتحلك IAM).
   - اضغط **Add permissions → Create inline policy → JSON** وحط الـ Policy دي (Least Privilege!):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "sagemaker:InvokeEndpoint",
      "Resource": "arn:aws:sagemaker:us-east-1:*:endpoint/foodloop-distribution-endpoint"
    }
  ]
}
```
   - سمّيها `AllowFoodLoopSageMakerInvoke` واضغط **Create policy**.
6. ارجع لـ Lambda → تاب **Test** → اعمل Test Event جديد وحط فيه JSON مثال الـ 8 حقول اللي فوق واضغط **Test**:
   - لازم يطلعلك `statusCode: 200` و`body: "{\"predicted_distribution_pct\": 6.07, \"priority\": \"urgent\"}"`!

✅ **مخرجات الشخص 3:** ابعت للفريق اسم الدالة (`foodloop-predict`) والـ `Lambda ARN` (موجود فوق على اليمين في صفحة Lambda).

---

# دور الشخص 4: Docker + ECR + ECS on EC2 (تشغيل الـ Backend)
**الخدمات المسؤولة منه:** Docker، Amazon ECR، IAM Task/Execution Roles، Amazon ECS Cluster (EC2 + ASG)، Task Definition، ECS Service.
**يبدأ بعد:** الشخص 1، 2، 3 (ويتنسق مع الشخص 5 في خطوة الـ Target Group).

### الخطوات التفصيلية:

#### الخطوة 4.1: إنشاء ECR Repository ورفع الـ Docker Image
1. افتح خدمة **Amazon ECR** → **Repositories** → **Create repository**:
   - **Visibility:** `Private`
   - **Repository name:** `foodloop-backend`
   - اضغط **Create repository** وانسخ الـ **URI**.
2. على جهازك (شغّل Docker Desktop الأول وافتح PowerShell جوه فولدر `FoodLoop\backend`):
   *(تأكد إنك عامل `aws configure` بحساب AWS بتاعك)*
```powershell
$ACCOUNT_ID = (aws sts get-caller-identity --query Account --output text)
$REGION = "us-east-1"
$ECR_URI = "$ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/foodloop-backend"

# 1) تسجيل الدخول لـ ECR
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin "$ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com"

# 2) بناء الـ Docker Image من backend/Dockerfile
docker build -t foodloop-backend:latest .

# 3) عمل Tag ورفع الصورة على ECR
docker tag foodloop-backend:latest "${ECR_URI}:latest"
docker push "${ECR_URI}:latest"
```

#### الخطوة 4.2: إنشاء الـ 2 IAM Roles للـ ECS
افتح خدمة **IAM → Roles → Create role**:

1. **Role 1: `foodloop-ecs-execution-role`** (اللي بيشتغل بيه ECS نفسه لسحب الصورة والأسرار)
   - **Trusted entity:** AWS service → **Elastic Container Service** → **Elastic Container Service Task**.
   - **Permissions:** أضف الـ Managed Policy: `AmazonECSTaskExecutionRolePolicy`.
   - بعد الإنشاء، افتح الـ Role → **Add permissions → Create inline policy → JSON** عشان يقدر يقرأ من Secrets Manager:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["secretsmanager:GetSecretValue"],
      "Resource": "<ضع_هنا_SECRET_ARN_من_الشخص_2>"
    }
  ]
}
```

2. **Role 2: `foodloop-ecs-task-role`** (اللي كود Node.js بيستخدمه لرفع الصور واستدعاء Lambda)
   - **Trusted entity:** AWS service → **Elastic Container Service** → **Elastic Container Service Task**.
   - بعد الإنشاء، أضف **Inline policy → JSON**:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::<اسم_BUCKET_الصور_من_الشخص_2>/donations/*"
    },
    {
      "Effect": "Allow",
      "Action": ["lambda:InvokeFunction"],
      "Resource": "<ضع_هنا_LAMBDA_ARN_من_الشخص_3>"
    }
  ]
}
```

#### الخطوة 4.3: إنشاء ECS Cluster على EC2 (مع Auto Scaling Group)
1. افتح خدمة **Amazon ECS** → **Clusters** → **Create cluster**:
   - **Cluster name:** `foodloop-cluster`
   - **Infrastructure:** شيل `AWS Fargate` وعلّم على **`Amazon EC2 instances`** فقط!
   - **Auto Scaling group:** `Create new ASG`
   - **Operating system:** `Amazon Linux 2023`
   - **EC2 instance type:** `t3.small` (أو `t2.micro` لو في Free Tier — `t3.small` أريح في الرامات لـ Node + Prisma).
   - **Desired capacity:** Min `1` / Max `2` (أو `2` للـ 2 AZs لو الميزانية تسمح).
   - **Network settings:**
     - **VPC:** `foodloop-vpc`
     - **Subnets:** اختار الـ **2 Private App Subnets** (`foodloop-private-app-1`, `foodloop-private-app-2`).
     - **Security group:** اختار **`ECS-SG`**.
     - **Auto-assign public IP:** **`Turn off`** *(عشان السيرفرات تفضل Private!)*.
   - اضغط **Create** واستنى ~3 دقائق لحد ما الـ EC2 instance تظهر في تاب **Infrastructure**.

#### الخطوة 4.4: إنشاء Task Definition
من قائمة ECS الشمال → **Task definitions → Create new task definition**:
- **Task definition family:** `foodloop-backend-task`
- **Launch type:** `Amazon EC2 instances`
- **Network mode:** `awsvpc` (أو `bridge` — لو `awsvpc` هتحط `ECS-SG` على الـ Service).
- **Task size:** CPU `0.5 vCPU` | Memory `0.5 GB` (512 MB).
- **Task role:** `foodloop-ecs-task-role`
- **Task execution role:** `foodloop-ecs-execution-role`
- **Container - 1:**
  - **Name:** `foodloop-api`
  - **Image URI:** `<ECR_URI>:latest`
  - **Port mappings:** Container port `3000` | Protocol `TCP` | App protocol `HTTP`.
  - **Environment variables:**
    - `PORT` = `3000`
    - `AWS_REGION` = `us-east-1`
    - `S3_BUCKET` = `<اسم_BUCKET_الصور_من_الشخص_2>`
    - `PREDICTION_LAMBDA_NAME` = `foodloop-predict`
    - `TRUST_PROXY` = `2`
    - `CORS_ORIGINS` = `https://<CLOUDFRONT_DOMAIN>` *(يتحدث بعد ما الشخص 5 يعمل CloudFront)*
    - `CLOUDFRONT_DOMAIN` = `<CLOUDFRONT_DOMAIN>` *(بعد ما الشخص 5 يعمل CloudFront)*
    - `SEED_PASSWORD` = `ChangeMe123!`
  - **Secrets (ValueFrom = ARN):** *(مهم جدًا!)*
    - `DATABASE_URL` → ValueFrom: `<SECRET_ARN>:DATABASE_URL::`
    - `JWT_SECRET` → ValueFrom: `<SECRET_ARN>:JWT_SECRET::`
  - **Logging:** علّم على **Use log collection** → `awslogs` → `awslogs-group`: `/ecs/foodloop-backend`.
- اضغط **Create**.

#### الخطوة 4.5: تشغيل ECS Service (بعد ما الشخص 5 يعمل الـ Target Group والـ ALB)
1. افتح `foodloop-cluster` → تاب **Services** → **Create**:
   - **Compute options:** `Launch type` → `EC2`
   - **Task definition:** `foodloop-backend-task` (آخر Revision)
   - **Service name:** `foodloop-backend-service`
   - **Desired tasks:** `1` (أو `2`)
   - **Networking:** `foodloop-vpc` → اختار الـ 2 `Private App Subnets` → Security Group: `ECS-SG`.
   - **Load balancing:** اختار **`Application Load Balancer`** → Use an existing load balancer (`foodloop-alb`) → Use an existing target group (`foodloop-tg` من الشخص 5) → Health check grace period `60` seconds.
   - اضغط **Create**.
2. راقب تاب **Logs** لحد ما تشوف: `FoodLoop API listening on :3000` (وكمان `prisma migrate deploy` هيشتغل تلقائيًا ويعمل الجداول في RDS!).

#### الخطوة 4.6: تشغيل الـ Seed مرة واحدة لإنشاء حسابات الدخول في RDS
1. في `foodloop-cluster` → تاب **Tasks** → **Run new task**:
   - نفس إعدادات `foodloop-backend-task` و`Private App Subnets` و`ECS-SG`.
   - افتح **Container overrides** → في **Command** اكتب: `node,prisma/seed.js`
   - اضغط **Create** — هيشتغل ثواني ويطبع في CloudWatch Logs: `Seeded users: provider@foodloop.test, charity@foodloop.test, admin@foodloop.test` ويقفل لوحده!

---

# دور الشخص 5: الـ Load Balancer والـ Frontend والـ CloudFront
**الخدمات المسؤولة منه:** Application Load Balancer (ALB)، Target Group، React Production Build، S3 Frontend Upload، Amazon CloudFront (OAC + 3 Origins).
**يبدأ بعد:** الشخص 1 و 2.

### الخطوات التفصيلية:

#### الخطوة 5.1: إنشاء Target Group و Application Load Balancer (يُفضّل تعملها بدري عشان الشخص 4 يربط عليها!)
1. افتح خدمة **EC2** → من القائمة الشمال تحت **Load Balancing**:
   - افتح **Target Groups** → **Create target group**:
     - **Target type:** `IP addresses` *(لو ECS Task على `awsvpc`)* أو `Instances` *(لو `bridge`)*.
     - **Target group name:** `foodloop-tg`
     - **Protocol / Port:** `HTTP` / `3000`
     - **VPC:** `foodloop-vpc`
     - **Health checks:** Path: **`/health`** *(مهم جدًا!)*
     - اضغط **Next** → **Create target group**.
2. افتح **Load Balancers** → **Create load balancer** → **Application Load Balancer**:
   - **Name:** `foodloop-alb`
   - **Scheme:** `Internet-facing`
   - **Network mapping:** VPC: `foodloop-vpc` → اختار الـ **2 Public Subnets**.
   - **Security groups:** اختار **`ALB-SG`** وشيل `default`.
   - **Listeners:** `HTTP` port `80` → Forward to `foodloop-tg`.
   - اضغط **Create load balancer**، واستنى 3 دقائق ثم انسخ الـ **DNS name** وادّيه للشخص 4.
3. بعد ما الشخص 4 يشغّل ECS، افتح في المتصفح `http://<ALB_DNS>/health` — لازم يرجّع `{"status":"ok"}`!

#### الخطوة 5.2: بناء ورفع React Frontend على S3
1. على جهازك، افتح PowerShell جوه فولدر `FoodLoop\frontend`:
   *(اتأكد إن `VITE_API_URL` فاضي عشان الطلبات تروح `/api/*` على نفس دومين CloudFront بدون مشاكل CORS)*
```powershell
npm.cmd install
npm.cmd run build
aws s3 sync .\dist s3://<اسم_BUCKET_الفرونت_من_الشخص_2> --delete
```
*(أو ارفع محتويات مجلد `frontend/dist/` يدويًا من AWS Console → S3 → Upload).*

#### الخطوة 5.3: إنشاء Amazon CloudFront Distribution (القلب اللي بيجمع الموقع كله!)
1. افتح خدمة **CloudFront** → **Create distribution**:
   - **Origin 1 (الافتراضي — React SPA):**
     - **Origin domain:** اختار `foodloop-frontend-xxxx.s3.us-east-1.amazonaws.com`
     - **Origin access:** اختار **`Origin access control settings (recommended)`** → اضغط **Create new OAC** → Create.
     - **Viewer protocol policy:** `Redirect HTTP to HTTPS`
     - **Default root object:** `index.html`
   - **Web Application Firewall (WAF):** سيبها دلوقتي (الشخص 6 هيربطها بالـ Web ACL).
   - اضغط **Create distribution**.
   - **خطوة مهمة جدًا بعد الإنشاء:** هتلاقي شريط أصفر فوق بيقول **Copy policy** — اضغط عليه، وروح للـ Frontend S3 Bucket → **Permissions → Bucket policy → Edit** والصقها واعمل Save! (دي اللي بتسمح لـ CloudFront فقط يقرأ من S3 الخاص).

2. **إعداد SPA Routing (عشان لما تعمل Refresh على `/listings` ما يطلعش 403/404):**
   - جوه الـ Distribution → تاب **Error pages** → **Create custom error response** مرتين:
     - Error code `403` → Customize: Yes → Response page path: `/index.html` → HTTP Response code: `200`.
     - Error code `404` → Customize: Yes → Response page path: `/index.html` → HTTP Response code: `200`.

3. **إضافة Origin 2 (صور التبرعات — Private S3):**
   - تاب **Origins → Create origin**:
     - **Origin domain:** `foodloop-images-xxxx.s3.us-east-1.amazonaws.com`
     - **Origin access:** OAC (نفس الـ OAC) → وانسخ الـ Bucket Policy وحطها في الـ Images S3 Bucket!
   - تاب **Behaviors → Create behavior**:
     - **Path pattern:** `/donations/*`
     - **Origin:** Images S3 Origin
     - **Viewer protocol policy:** `Redirect HTTP to HTTPS`
     - *(اختياري لو هتفعل CloudFront Signed URLs: فعّل Restrict viewer access → Trusted key groups، وسلّم الـ Key Pair ID + Private Key للشخص 4 يحطهم في ECS env vars)*.

4. **إضافة Origin 3 (الـ Backend API — ALB):**
   - تاب **Origins → Create origin**:
     - **Origin domain:** `<ALB_DNS>`
     - **Protocol:** `HTTP only` (port `80`) *(أو `HTTPS only` لو عندكم شهادة ACM على الدومين)*.
     - **Add custom header:**
       - Header name: `X-Origin-Verify`
       - Value: `(اكتب كلمة سر قوية طويلة مثلاً FoodLoopSecretOrigin2026!)`
   - تاب **Behaviors → Create behavior**:
     - **Path pattern:** `/api/*`
     - **Origin:** ALB Origin
     - **Viewer protocol policy:** `Redirect HTTP to HTTPS`
     - **Allowed HTTP methods:** `GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE` *(إجباري عشان POST وPATCH يشتغلوا!)*.
     - **Cache policy:** **`CachingDisabled`** *(إجباري!)*.
     - **Origin request policy:** **`AllViewer`** *(أو `AllViewerExceptHostHeader` — إجباري عشان `Authorization` header يوصل للـ Backend!)*.

#### الخطوة 5.4: قفل الـ ALB على CloudFront فقط (Security Hardening)
1. **قفل `ALB-SG`:** افتح VPC → Security Groups → `ALB-SG` → Edit inbound rules → امسح `0.0.0.0/0` وحط بدلها الـ AWS Managed Prefix List: **`com.amazonaws.global.cloudfront.origin-facing`**.
2. **التحقق من `X-Origin-Verify` على الـ ALB:** افتح EC2 → Load Balancers → `foodloop-alb` → Listeners → HTTP:80 → **Manage rules**:
   - عدّل الـ Default Rule إنها ترجّع **Fixed response: `403 Forbidden`**.
   - أضف Rule رقم 1: **IF** HTTP header `X-Origin-Verify` equals `FoodLoopSecretOrigin2026!` **THEN** Forward to `foodloop-tg`.

✅ **مخرجات الشخص 5:** ابعت رابط الموقع النهائي (`https://xxxx.cloudfront.net`) للشخص 4 (عشان يحطه في `CORS_ORIGINS` و`CLOUDFRONT_DOMAIN` ويعمل Redeploy للـ ECS Service) وللشخص 6 (عشان يربط WAF).

---

# دور الشخص 6: الحماية (AWS WAF) + الاختبار الشامل + التوثيق والمناقشة
**الخدمات المسؤولة منه:** AWS WAF (2 Web ACLs — CloudFront + ALB)، WAF Blocking Demo، QA Testing، توثيق التسليم النهائي.
**يبدأ:** يجهّز قواعد WAF والاختبار بمجرد جاهزية الـ ALB وCloudFront.

### الخطوات التفصيلية:

#### الخطوة 6.1: إنشاء Web ACL #1 لـ CloudFront (إجباري لـ S3 + SPA — Section 6!)
1. افتح خدمة **WAF & Shield** → **Web ACLs** → **Create web ACL**.
2. **Resource type:** اختار **`Amazon CloudFront distributions`** *(تلقائيًا هيحولك لـ Global / `us-east-1`)*.
3. **Name:** `foodloop-cloudfront-waf`
4. **Associated AWS resources:** اضغط **Add AWS resources** واختار الـ CloudFront Distribution بتاعة FoodLoop.
5. **Add rules → Add managed rule groups → AWS managed rule groups:**
   - فعّل **`Core rule set (AWSManagedRulesCommonRuleSet)`** *(بيصد XSS وهجمات شائعة)*.
   - فعّل **`SQL database (AWSManagedRulesSQLiRuleSet)`** *(بيصد SQL Injection)*.
6. **Add rules → Add my own rules and rule groups → Rule builder:**
   - Name: `RateLimitRule`
   - Type: **`Rate-based rule`** | Rate limit: `500` requests per 5 minutes | Action: **`Block`**.
7. اضغط **Next → Next → Create web ACL**.

#### الخطوة 6.2: إنشاء Web ACL #2 للـ Application Load Balancer (إجباري — Section 6!)
1. في **WAF & Shield → Web ACLs → Create web ACL**:
   - **Resource type:** اختار **`Regional resources`** (في `us-east-1`).
   - **Name:** `foodloop-alb-waf`
   - **Associated AWS resources:** أضف `foodloop-alb`.
   - أضف نفس الـ 3 قواعد: `AWSManagedRulesCommonRuleSet` + `AWSManagedRulesSQLiRuleSet` + `RateLimitRule`.
   - *(ملاحظة مهمة: لو قاعدة `SizeRestrictions_BODY` في Core Rule Set عملت Block لرفع صورة كبيرة > 8KB، افتح القاعدة وحول `SizeRestrictions_BODY` فقط إلى `Count` أو اعمل Override بسيط عشان رفع الصور يشتغل بسلاسة مع بقاء باقي الحماية شغالة!)*.

#### الخطوة 6.3: تجهيز عرض حظر WAF للمناقشة (إلزامي في Section 6!)
جرّب الأوامر دي في المتصفح أو PowerShell وخُد Screenshot لرسالة `403 Forbidden`:
```powershell
# 1) اختبار XSS Block على CloudFront WAF (لازم يرجع 403 Forbidden)
curl.exe -i "https://<CLOUDFRONT_DOMAIN>/?q=<script>alert(1)</script>"

# 2) اختبار SQL Injection Block على /api/* (لازم يرجع 403 Forbidden)
curl.exe -i "https://<CLOUDFRONT_DOMAIN>/api/donations?id=1%20OR%201=1"
```
افتح **WAF & Shield → Web ACL → Sampled requests** وخد Screenshot لطلبات الـ `BLOCK` عشان توريها للجنة!

#### الخطوة 6.4: قائمة الاختبار النهائي الشامل (QA Checklist)
افتح `https://<CLOUDFRONT_DOMAIN>` وتأكد من نجاح الـ 9 خطوات دول (وخُد Screenshots لكل خطوة لتوثيق Phase 3):
- [ ] **الصفحة 1 (`Login`):** الدخول بحساب `provider@foodloop.test` (`ChangeMe123!`) — والتأكد إن الباسورد الغلط يرفضه.
- [ ] **الصفحة 2 (`Dashboard`):** عرض الإحصائيات بدون أخطاء.
- [ ] **الصفحة 3 (`Add Donation`):** إضافة تبرع جديد (مثال: Bakery، 120، 3 أيام، Shelf life 6، Value 2.8، Ambient، Grocery partner) + **رفع صورة** ← التأكد إن الصورة ظهرت من دومين CloudFront مش من S3 مباشرة!
- [ ] **الصفحة 4 (`Donation Detail`):** فتح التبرع والضغط على **Run prediction** ← التأكد إن النتيجة رجعت **`6.07%` — `Urgent`** من AWS Lambda + SageMaker!
- [ ] **الصفحة 5 (`Listings`):** تسجيل دخول بحساب `charity@foodloop.test` ورؤية التبرع المتاح وطلب جمعه (**Request collection**).
- [ ] **الصفحة 6 (`Requests`):** رجوع بحساب Provider وقبول الطلب (**Accept**) ثم (**Mark collected**).
- [ ] **الصفحة 7 (`AI Predictions`):** تسجيل دخول بحساب `admin@foodloop.test` ومراجعة صفحة التوقعات والـ Dashboard.
- [ ] **اختبار الأمان:** فتح رابط الصورة المباشر على `s3.amazonaws.com` ← لازم يرجّع `Access Denied` (403).
- [ ] **اختبار WAF:** الطلبات الخبيثة بترجّع `403 Forbidden`.

#### الخطوة 6.5: تجهيز ملفات التسليم النهائي (Section 9)
1. رابط الموقع المرفوع على AWS (`https://xxxx.cloudfront.net`).
2. ملفات المشروع كاملة شاملًا `backend/Dockerfile` و`ml/lambda_function.py` و`ml/code/inference.py`.
3. ملف الـ Architecture Diagram النهائي: [FoodLoop_AWS_Architecture.drawio](FoodLoop_AWS_Architecture.drawio) (وصورة PNG/PDF منه).
4. استكمال الـ Screenshots وجدول توزيع الشغل (Work Logs) في ملف توثيق Phase 3.

---

## ⚠️ أشهر 7 أخطاء بيقع فيها المبتدئين (احذروا منها!)

1. **نسيان `CachingDisabled` أو `AllViewer` على `/api/*` في CloudFront:** ده بيخلي CloudFront يمسح الـ `Authorization` header فكل الطلبات ترجع `401 Unauthorized`!
2. **نسيان الـ Bucket Policy بتاعة OAC في S3:** ده بيخلي الموقع يفتح `403 Access Denied`.
3. **فتح S3 Public بالغلط:** بينقّص درجات فورًا حسب تحذير Section 6.
4. **Timeout بتاع Lambda على `3 ثواني`:** مع SageMaker Serverless ممكن أول طلب ياخد 5–10 ثواني (Cold Start) — خليه **`30 ثانية`**.
5. **نسيان `SizeRestrictions_BODY` في WAF عند رفع الصور:** AWS Core Rule Set افتراضيًا بيمنع أي Body أكبر من 8KB! لو رفع صورة > 8KB رجع `403`، ادخل في WAF Core Rule Set وحول قاعدة `SizeRestrictions_BODY` فقط إلى `Count`.
6. **تعارض `scikit-learn` في SageMaker:** اتأكد إن `ml/code/requirements.txt` جوه `model.tar.gz` بيحتوي على `scikit-learn==1.6.1`.
7. **حماية الرصيد بعد المناقشة:** بعد ما تخلصوا المناقشة وتاخدوا الدرجات، امسحوا بالترتيب: `ECS Service/Cluster (EC2)` ← `ALB` ← `NAT Gateway` ← `RDS` ← `SageMaker Endpoint` عشان ما يسحبش رصيد على الفاضي.

---

## 🎓 ملخص سريع للمناقشة الفردية (لكل الـ 6 طلاب — Section 8)

اقرأوا الـ 8 أسئلة دول قبل المناقشة بربع ساعة عشان أي عضو يقدر يجاوب بثقة:

1. **إزاي الطلب بيمشي من المستخدم لحد الداتابيز؟**
   `User (HTTPS) → CloudFront (+ CloudFront WAF) → IGW → ALB (+ Regional WAF & ALB-SG) → ECS on EC2 (Private App Subnet, Port 3000, ECS-SG) → RDS PostgreSQL (Private DB Subnet, Port 5432, RDS-SG)`.
2. **ليه حطيتوا 2 WAF Web ACLs مش واحد بس؟**
   لأن المتطلب (Sec 6) بيشترط حماية **كل** نقطة عامة على الإنترنت: `CloudFront WAF` بيحمي الـ Static SPA وصور S3 (وطلبات `/api/*` عند الـ Edge)، و`Regional ALB WAF` بيحمي الـ ALB والـ Backend Service.
3. **فين الـ WAF على Lambda وSageMaker؟**
   **ملهمش أي Public Endpoint** (مفيش API Gateway عام). المستخدم بيطلب التوقع عبر `POST /api/predictions` اللي بيمر أصلاً على **CloudFront WAF + ALB WAF + JWT Auth + RBAC**، وبعدها الـ Backend بينادي Lambda داخليًا بصلاحية IAM (`Task Role`)، وLambda بتنادي SageMaker بصلاحية IAM (`Execution Role`).
4. **إزاي S3 مقفول (Private) ومع ذلك الموقع والصور بتفتح؟**
   باستخدام **CloudFront Origin Access Control (OAC)** مع Bucket Policy تسمح لـ CloudFront فقط بالقراءة، وصور التبرعات الخاصة محمية بـ CloudFront Signed URLs، ورفع الصور من الـ Backend بيمشي خاص ومجاني عبر **S3 Gateway VPC Endpoint**.
5. **ليه الـ ECS والـ RDS في Private Subnets؟ وإزاي ECS بينزل الصور من ECR ويكلم Lambda؟**
   عزل الـ App والـ DB عن الإنترنت المباشر (Least Privilege). الـ ECS بيخرج لـ ECR وLambda وSecrets Manager وCloudWatch عبر الـ **NAT Gateway** الموجود في الـ Public Subnet، وبيوصل لـ S3 عبر **S3 Gateway VPC Endpoint**.
6. **إيه الفرق بين `ECS Task Execution Role` و `ECS Task Role`؟**
   - `Task Execution Role`: يستخدمه AWS ECS نفسه عشان يسحب Docker image من ECR، ويجيب الأسرار من Secrets Manager، ويبعت Logs لـ CloudWatch.
   - `Task Role`: يستخدمه كود Node.js جوه الكونتينر عشان يرفع/يقرأ من S3 وينادي Lambda.
7. **إيه فايدة موديل الـ ML بالظبط في FoodLoop؟**
   موديل `RandomForestRegressor` بياخد 8 خصائص للتبرع (الكمية، الأيام المتبقية، عمر الصلاحية، نسبة الطزاجة، القيمة، التصنيف، نوع التخزين، نوع المتبرع) ويتوقع **نسبة التوزيع قبل انتهاء الصلاحية (`0–100%`)**؛ لو أقل من `20%` بيدّيه شارة **`Urgent`** لمساعدة الفريق والجمعيات في ترتيب الأولويات (ولا يُستخدم أبدًا لتحديد سلامة الطعام).
8. **إيه اللي بيحصل في الداتابيز لو جمعيتين طلبوا نفس التبرع؟**
   الـ Backend بيستخدم **Database Transaction** بشرط ذري (`updateMany` حيث الحالة `AVAILABLE` تتحول لـ `RESERVED`) فمستحيل يتقبل غير طلب واحد فقط لكل تبرع، وأي طلبات تانية معلّقة بتترفض تلقائيًا.
