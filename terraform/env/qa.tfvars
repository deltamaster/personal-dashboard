# QA stack — full hosted clone of prod at pd-qa.huhansen.com (Singapore).
# Static frontend on OSS + FC API + CDN, with Microsoft auth ENFORCED
# (no auth bypass). Separate FC function name so it does not collide with prod.
# Public site mirror: www-qa.huhansen.com.

region            = "ap-southeast-1"
ots_instance_name = "pd-dash-qa"
oss_web_bucket    = "pd-web-qa"
oss_vault_bucket  = "pd-vault-qa"
fc_function_name  = "api-qa"
domain            = "pd-qa.huhansen.com"
auth_url          = "https://pd-qa.huhansen.com"
cdn_scope         = "overseas"
create_cdn_domain = true

# Public personal site QA — www-qa.huhansen.com (mirrors www.huhansen.cn).
# Cloudflare terminates visitor HTTPS; Aliyun CDN SSL stays off like pd-qa.
create_www_site         = true
www_domain              = "www-qa.huhansen.com"
oss_www_bucket          = "huhansen-www-qa"
www_songs_function_name = "www-songs-qa"
