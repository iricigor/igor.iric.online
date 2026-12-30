# Copilot instructions

## Validation site cleanup

- After confirming that a pull request has merged, delete any temporary validation
  site or preview environment you created for that PR.
- The Azure Static Web Apps workflow closes the PR preview automatically when the
  PR is closed. Verify that cleanup succeeded and remove any separately created
  validation sites.
- Delete only resources associated with that PR; never delete the production site
  or another PR's validation environment.
- If cleanup fails or you lack permission, report the remaining validation site
  and the blocker rather than claiming cleanup is complete.
