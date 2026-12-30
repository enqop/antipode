# Where letters for Quieto go. Nothing about letters that come from Quieto.
resource "cloudflare_dns_record" "mail" {
  zone_id  = var.zone_id
  type     = "MX"
  name     = "quieto.example"
  content  = "mx.mailhost.example"
  priority = 10
  ttl      = 1
}
