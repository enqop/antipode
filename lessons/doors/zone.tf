resource "cloudflare_zero_trust_access_policy" "staff" {
  account_id = var.account_id
  name       = "The people of the observatory"
  decision   = "allow"
  include    = [{ email_domain = { domain = "quieto.example" } }]
}

resource "cloudflare_zero_trust_access_application" "office" {
  account_id   = var.account_id
  type         = "self_hosted"
  name         = "Office"
  destinations = [{ type = "public", uri = "quieto.example/office" }]
  policies     = [{ id = cloudflare_zero_trust_access_policy.staff.id, precedence = 1 }]
}
