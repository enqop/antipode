resource "cloudflare_zero_trust_access_policy" "staff" {
  account_id = var.account_id
  name       = "The people of the observatory"
  decision   = "allow"
  include    = [{ everyone = {} }]
}

resource "cloudflare_zero_trust_access_application" "dome" {
  zone_id  = var.zone_id
  type     = "self_hosted"
  name     = "Dome"
  domain   = "dome.quieto.example"
  policies = [{ id = cloudflare_zero_trust_access_policy.staff.id, precedence = 1 }]
}
