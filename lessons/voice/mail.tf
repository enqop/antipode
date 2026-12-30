resource "cloudflare_dns_record" "mail" {
  zone_id  = var.zone_id
  type     = "MX"
  name     = "quieto.example"
  content  = "mx.mailhost.example"
  priority = 10
  ttl      = 1
}

# SPF: which computers may send for us? Those of our mail service.
resource "cloudflare_dns_record" "spf" {
  zone_id = var.zone_id
  type    = "TXT"
  name    = "quieto.example"
  content = "v=spf1 include:_spf.mailhost.example ~all"
  ttl     = 1
}

# DKIM: the key of our mail service, and the key of Posta, who sends our newsletter.
resource "cloudflare_dns_record" "dkim_mailhost" {
  zone_id = var.zone_id
  type    = "TXT"
  name    = "mh._domainkey"
  content = "v=DKIM1; k=rsa; p=MIIBIjANmailhost"
  ttl     = 1
}

resource "cloudflare_dns_record" "dkim_posta" {
  zone_id = var.zone_id
  type    = "CNAME"
  name    = "posta.quieto.example"
  content = "quieto.dkim.posta.example"
  proxied = false
  ttl     = 1
}

# DMARC: what should others do with letters that only pretend to be from us?
resource "cloudflare_dns_record" "dmarc" {
  zone_id = var.zone_id
  type    = "TXT"
  name    = "_dmarc.quieto.example"
  content = "v=DMARC1; p=none; rua=mailto:reports@quieto.example"
  ttl     = 1
}
