resource "cloudflare_zero_trust_access_policy" "staff" {
  account_id = var.account_id
  name       = "The people of the observatory"
  decision   = "allow"
  include    = [{ email_domain = { domain = "quieto.example" } }]
}

# The office asks for a second proof: six numbers from an app on the phone.
resource "cloudflare_zero_trust_access_application" "office" {
  account_id   = var.account_id
  type         = "self_hosted"
  name         = "Office"
  destinations = [{ type = "public", uri = "quieto.example/office" }]
  policies     = [{ id = cloudflare_zero_trust_access_policy.staff.id, precedence = 1 }]
  mfa_config = {
    allowed_authenticators = ["totp"]
    session_duration       = "8h"
  }
}
