# TLS certificate renewal

Shanghai CDN HTTPS for `pd.huhansen.cn` and `www.huhansen.cn` uses Alibaba CAS **个人测试证书** (free DV, 90 days). Those certificates cannot be renewed in place. Issue a new pair, attach them to CDN, then record the numeric CertificateIds in Terraform.

QA (`pd-qa.huhansen.com`) is Cloudflare-proxied. Its browser certificate is Cloudflare Universal SSL, not CAS. Do not run this procedure for QA.

CAS region: `cn-hangzhou`. CDN attach uses `cert_type=cas` and `cert_region=cn-hangzhou`.

| Host | tfvars key | SANs on the issued cert |
|---|---|---|
| `pd.huhansen.cn` | `cdn_cas_cert_id` | `pd.huhansen.cn`, `www.pd.huhansen.cn` |
| `www.huhansen.cn` | `www_cdn_cas_cert_id` | `www.huhansen.cn`, `huhansen.cn` |

Terraform and CDN need the numeric **CertificateId** (`29257116`). The `cas_dv-cn-…` value is the InstanceId and will not attach.

## When to renew

Start when CAS `ListInstances` shows `willExpire`, or about two weeks before `notAfter`. On 2026-12-20 the live certs were replaced with a pair valid through 2027-03-20 07:59:59 Asia/Shanghai.

A Shanghai apply writes whatever CertificateIds are in `terraform/env/cn-shanghai.tfvars`. If those IDs are expired, apply puts the expired certs back on CDN and browsers fail. Update tfvars in the same change as the live attach.

## Permissions

Assume the project RAM role in `ALIBABA_CLOUD_ROLE_ARN` (`resourceadmin`).

| Policy | Why |
|---|---|
| `AliyunYundunCertFullAccess` | CAS list / apply / read CertificateId |
| `AliyunBSSFullAccess` | `bssopenapi CreateInstance` (`bss:ModifyInstance`). Cert policies alone cannot buy the instance |
| `AliyunDNSFullAccess` or `AliyunPubDNSFullAccess` | Validation TXT on `huhansen.cn` |
| `AliyunCDNFullAccess` | Attach the CertificateId to each CDN domain |

`CreateInstance` returning `NotAuthorized` means the role is missing `bss:ModifyInstance`. `AliyunBSSOrderAccess` is not enough.

Price must be **0 CNY**. Do not buy DV Test Pro or a paid DV cert unless that is an explicit decision.

## Do not use the old CAS order APIs

`CreateCertificateRequest`, `CreateCertificateForPackageRequest`, and `CreateCertificateWithCsrRequest` with `digicert-free-1-free` return `InsufficientQuota`. `terraform/scripts/cdn-ensure-cas-cert.sh` still uses that V1 path and reuses any unexpired cert, so it will not issue replacements. Use the V2 instance flow below.

## Issue and attach

Configure the CLI with the project RAM user, then AssumeRole. CAS calls use `--profile cas --region cn-hangzhou`.

### 1. Inspect current certs

```bash
aliyun cas ListInstances --ShowSize 50 --CurrentPage 1 --profile cas --region cn-hangzhou
aliyun cas ListContact --profile cas --region cn-hangzhou
```

Reuse an `inactive` TEST instance if one already exists. Otherwise buy one instance per domain.

### 2. Confirm the free price, then buy

```bash
aliyun bssopenapi GetSubscriptionPrice \
  --ProductCode cas --ProductType cas_dv_public_cn --SubscriptionType Subscription \
  --OrderType NewOrder --ServicePeriodUnit Month --ServicePeriodQuantity 3 --Quantity 1 \
  --ModuleList.1.ModuleCode certdomain --ModuleList.1.Config 'certdomain:dv' \
  --ModuleList.2.ModuleCode fullDomainCount --ModuleList.2.Config 'fullDomainCount:1' \
  --ModuleList.3.ModuleCode fullSpec --ModuleList.3.Config 'fullSpec:ss.dv.t' \
  --ModuleList.4.ModuleCode merge --ModuleList.4.Config 'merge:0' \
  --ModuleList.5.ModuleCode product --ModuleList.5.Config 'product:testCert_product' \
  --profile cas --region cn-hangzhou
```

Stop if `Data.TradePrice` is not `0`. Then create one instance per domain:

```bash
aliyun bssopenapi CreateInstance \
  --ProductCode cas --ProductType cas_dv_public_cn --SubscriptionType Subscription \
  --Period 3 --RenewalStatus ManualRenewal \
  --Parameter.1.Code certdomain --Parameter.1.Value dv \
  --Parameter.2.Code fullDomainCount --Parameter.2.Value 1 \
  --Parameter.3.Code fullSpec --Parameter.3.Value ss.dv.t \
  --Parameter.4.Code merge --Parameter.4.Value 0 \
  --Parameter.5.Code product --Parameter.5.Value testCert_product \
  --profile cas --region cn-hangzhou
```

Wait until `ListInstances` shows the new `cas_dv-cn-…` InstanceId with `Status=inactive`.

### 3. Apply for each domain

Use the existing CAS contact (`ListContact` → `ContactId`). Copy city / province / country from a previous issued instance (`GetInstanceDetail`). CSR stays `online`.

```bash
aliyun cas UpdateInstance \
  --InstanceId <InstanceId> \
  --CertificateName cert-pd-huhansen-cn \
  --Domain pd.huhansen.cn \
  --KeyAlgorithm RSA_2048 \
  --AutoReissue disable \
  --ContactIdList.1 <ContactId> \
  --GenerateCsrMethod online \
  --ValidationMethod DNS \
  --City '<City>' --Province '<Province>' --CountryCode CN \
  --profile cas --region cn-hangzhou

aliyun cas ApplyCertificate --InstanceId <InstanceId> --profile cas --region cn-hangzhou
```

Repeat for `www.huhansen.cn` on the second instance.

### 4. DNS validation

`GetInstanceDetail` returns `DomainValidationList`. Typical records on zone `huhansen.cn`:

| Domain | RR | Type |
|---|---|---|
| `pd.huhansen.cn` | `_dnsauth.pd` | TXT |
| `www.huhansen.cn` | `_dnsauth` | TXT |

If the domain uses Alibaba DNS in this account, CAS often writes the TXT itself. Otherwise add the value from `ValidationValue`. Extra older `_dnsauth` TXT values on the same RR can stay.

Poll `GetInstanceDetail` until `CertificateStatus=issued` and `CertificateId` is set. Confirm dates with `GetUserCertificateDetail --CertId <CertificateId>` (do not print the private key).

### 5. Attach to CDN immediately

Do this even if the next Terraform apply is blocked. Use the CAS certificate **Name** from `GetUserCertificateDetail`.

```bash
aliyun cdn SetCdnDomainSSLCertificate \
  --DomainName pd.huhansen.cn \
  --CertName <CertName> \
  --CertId <CertificateId> \
  --CertType cas \
  --CertRegion cn-hangzhou \
  --SSLProtocol on \
  --profile cas --region cn-hangzhou
```

Repeat for `www.huhansen.cn`. Then check:

```bash
echo | openssl s_client -servername pd.huhansen.cn -connect pd.huhansen.cn:443 2>/dev/null \
  | openssl x509 -noout -subject -dates -ext subjectAltName
curl -sI -o /dev/null -w "%{http_code} %{ssl_verify_result}\n" https://pd.huhansen.cn/
```

Expect HTTP 200, `ssl_verify_result=0`, and `notAfter` about 90 days out. Repeat for `www.huhansen.cn`.

### 6. Record the IDs and let Terraform catch up

Set in `terraform/env/cn-shanghai.tfvars`:

```
cdn_cas_cert_id     = "<pd CertificateId>"
www_cdn_cas_cert_id = "<www CertificateId>"
```

Open a PR. Merging to `main` starts a Shanghai Terraform apply because the file is under `terraform/**`. That apply must see the new IDs, or it will reattach whatever is still in tfvars.

If apply fails after the live attach, leave the new certs on CDN and fix apply separately. Do not put the previous CertificateIds back.

## Console equivalent

CAS console: [https://yundun.console.aliyun.com/?p=cas](https://yundun.console.aliyun.com/?p=cas) → SSL 证书管理 V2.0 → 个人测试证书. Buy two 3-month free instances, apply for the two domains, finish DNS validation, deploy to CDN, then update tfvars as above. Console login is a RAM or account session; AccessKey alone cannot open the console.
