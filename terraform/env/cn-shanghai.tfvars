# Shanghai stack — pd.huhansen.cn (ICP complete). Apply via workflow_dispatch only.

region            = "cn-shanghai"
ots_instance_name = "pd-dashboard"
oss_web_bucket    = "huhansen-web"
oss_vault_bucket  = "personal-dashboard-vault"
domain            = "pd.huhansen.cn"
auth_url          = "https://pd.huhansen.cn"
cdn_scope         = "domestic"
www_cdn_scope     = "global"
create_cdn_domain = true
cdn_https_enabled = true
# CAS InstanceId cas_dv-cn-6tf53j7s700l → CertificateId for CDN cert_type=cas
cdn_cas_cert_id = "29257116"

# Public personal site — www.huhansen.cn (static pages + /api/songs → FC www-songs)
create_www_site   = true
www_domain        = "www.huhansen.cn"
oss_www_bucket    = "huhansen-www"
# CAS InstanceId cas_dv-cn-ez453j7sb00h → CertificateId for CDN cert_type=cas
www_cdn_cas_cert_id = "29257110"
