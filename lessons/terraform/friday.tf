# Settings of quieto.example. Change them here, not in the dashboard.

resource "cloudflare_dns_record" "www" {
  zone_id = var.zone_id
  name    = "www.quieto.example"
  type    = "A"
  content = "192.0.2.1"
  proxied = true
  ttl     = 1
}

resource "cloudflare_dns_record" "tickets" {
  zone_id = var.zone_id
  name    = "tickets.quieto.example"
  type    = "A"
  content = "192.0.2.1"
  proxied = true
  ttl     = 1
}

resource "cloudflare_zone_setting" "ssl" {
  zone_id    = var.zone_id
  setting_id = "ssl"
  value      = "strict"
}

resource "cloudflare_dns_record" "stars" {
  zone_id = var.zone_id
  name    = "stars.quieto.example"
  type    = "CNAME"
  content = "www.quieto.example"
  proxied = true
  ttl     = 1
}
