resource "cloudflare_zero_trust_tunnel_cloudflared" "mountain" {
  account_id = var.account_id
  name       = "mountain"
  config_src = "cloudflare"
}

# Which name leads to which program on the computer.
# cloudflared takes the first line that fits.
resource "cloudflare_zero_trust_tunnel_cloudflared_config" "mountain" {
  account_id = var.account_id
  tunnel_id  = cloudflare_zero_trust_tunnel_cloudflared.mountain.id

  config = {
    ingress = [
      { hostname = "quieto.example", service = "http://localhost:8080" },
      { service = "http_status:404" },
    ]
  }
}

resource "cloudflare_dns_record" "site" {
  zone_id = var.zone_id
  type    = "CNAME"
  name    = "quieto.example"
  content = "${cloudflare_zero_trust_tunnel_cloudflared.mountain.id}.cfargotunnel.com"
  proxied = true
  ttl     = 1
}
