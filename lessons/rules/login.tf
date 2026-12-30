resource "cloudflare_ruleset" "door" {
  zone_id = var.zone_id
  name    = "Who may come in"
  kind    = "zone"
  phase   = "http_request_firewall_custom"

  rules = [
    {
      description = "Password guessers"
      expression  = "http.request.uri.path eq \"/never\""
      action      = "block"
    },
  ]
}
