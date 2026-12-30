resource "cloudflare_zero_trust_access_policy" "staff" {
  account_id = var.account_id
  name       = "The people of the observatory"
  decision   = "allow"
  include    = [{ email_domain = { domain = "quieto.example" } }]
}

# An id and a secret, for a machine.
resource "cloudflare_zero_trust_access_service_token" "station" {
  account_id = var.account_id
  name       = "Weather station"
}

resource "cloudflare_zero_trust_access_policy" "station" {
  account_id = var.account_id
  name       = "The weather station"
  decision   = "allow"
  include    = [{ service_token = { token_id = cloudflare_zero_trust_access_service_token.station.id } }]
}

resource "cloudflare_zero_trust_access_application" "dome" {
  zone_id = var.zone_id
  type    = "self_hosted"
  name    = "Dome"
  domain  = "dome.quieto.example"
  policies = [
    { id = cloudflare_zero_trust_access_policy.station.id, precedence = 1 },
    { id = cloudflare_zero_trust_access_policy.staff.id, precedence = 2 },
  ]
}
