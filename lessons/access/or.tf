resource "cloudflare_zero_trust_access_policy" "staff" {
  account_id = var.account_id
  name       = "The people of the observatory"
  decision   = "allow"
  include = [
    { email_domain = { domain = "quieto.example" } },
    { geo = { country_code = "CL" } },
  ]
}

resource "cloudflare_zero_trust_access_application" "dome" {
  zone_id  = var.zone_id
  type     = "self_hosted"
  name     = "Dome"
  domain   = "dome.quieto.example"
  policies = [{ id = cloudflare_zero_trust_access_policy.staff.id, precedence = 1 }]
}
