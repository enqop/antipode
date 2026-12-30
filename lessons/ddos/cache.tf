resource "cloudflare_ruleset" "cache" {
  zone_id = var.zone_id
  name    = "What may be kept"
  kind    = "zone"
  phase   = "http_request_cache_settings"

  rules = [
    {
      description = "Keep the front page for ten minutes"
      expression  = "http.request.uri.path eq \"/\""
      action      = "set_cache_settings"
      action_parameters = {
        cache    = true
        edge_ttl = { mode = "override_origin", default = 600 }
      }
    },
  ]
}
