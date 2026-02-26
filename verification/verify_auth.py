
import os
import time
from playwright.sync_api import sync_playwright

def verify_auth_gate():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        try:
            page.goto("http://localhost:3000", timeout=10000)
        except Exception as e:
            print(f"Error connecting to server: {e}")
            return

        # 1. Verify Landing Page (Not logged in)
        print("Verifying Landing Page...")
        # Should NOT see "Identità Aziendale" (wizard step 0)
        # Should see "Accedi per Iniziare"

        if page.locator("text=Identità Aziendale").count() > 0:
            print("FAILURE: Wizard visible without login.")
        else:
            print("SUCCESS: Wizard hidden.")

        page.wait_for_selector("text=Accedi per Iniziare", timeout=5000)
        page.screenshot(path="verification/5_landing_page.png")
        print("Screenshot 5 taken: Landing Page")

        # 2. Login
        print("Clicking Login...")
        page.click("text=Accedi per Iniziare")
        page.wait_for_timeout(1500)

        # 3. Verify Redirect to Dashboard (or Wizard if new)
        # Default behavior: New user might go to Wizard if no projects, or Dashboard if implemented.
        # Logic in Index: if !user -> Landing. if user && showDashboard -> Dashboard. Else -> Wizard.
        # Initial state: showDashboard is false.
        # So after login, it renders Wizard (Step 0).

        print("Verifying redirection to Wizard...")
        page.wait_for_selector("text=Identità Aziendale", timeout=5000)
        page.screenshot(path="verification/6_logged_in_wizard.png")
        print("Screenshot 6 taken: Logged In (Wizard)")

        # 4. Verify Credit Display
        print("Verifying Credits...")
        page.wait_for_selector("text=9999 Crediti", timeout=5000)
        print("SUCCESS: 9999 Credits displayed.")

        browser.close()

if __name__ == "__main__":
    verify_auth_gate()
