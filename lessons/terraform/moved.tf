# Settings of quieto.example. Change them here, not in the dashboard.

resource "cloudflare_dns_record" "www" {
  zone_id = var.zone_id
  name    = "www.quieto.example"
  type    = "A"
  content = "192.0.2.1"
  proxied = true
  ttl     = 1
}

resource "cloudflare_dns_record" "booking" {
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

moved {
  from = cloudflare_dns_record.tickets
  to   = cloudflare_dns_record.booking
}
