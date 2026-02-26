
import os
import time
from playwright.sync_api import sync_playwright

def verify_app():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Navigate to the local server (assuming it's running on port 3000 as per vite.log)
        try:
            page.goto("http://localhost:3000", timeout=10000)
        except Exception as e:
            print(f"Error connecting to server: {e}")
            return

        # 1. Verify Login Button is present
        print("Verifying Login Button...")
        page.wait_for_selector("text=Accedi con Google", timeout=5000)

        # Take initial screenshot (Home Page - Logged Out)
        page.screenshot(path="verification/1_home_logged_out.png")
        print("Screenshot 1 taken: Home Page - Logged Out")

        # 2. Simulate Login
        print("Clicking Login...")
        page.click("text=Accedi con Google")

        # Wait for simulated login delay (800ms)
        page.wait_for_timeout(1500)

        # Verify Dashboard/User Info appears
        print("Verifying User Info...")
        page.wait_for_selector("text=Contabile User", timeout=5000)

        # Take screenshot (Home Page - Logged In)
        page.screenshot(path="verification/2_home_logged_in.png")
        print("Screenshot 2 taken: Home Page - Logged In")

        # 3. Verify Dashboard Button
        print("Clicking Dashboard...")
        page.click("text=Dashboard")

        # Wait for Dashboard to render
        page.wait_for_timeout(500)
        page.wait_for_selector("text=I tuoi Progetti", timeout=5000)

        # Take screenshot (Dashboard)
        page.screenshot(path="verification/3_dashboard.png")
        print("Screenshot 3 taken: Dashboard")

        # 4. Create New Project
        print("Clicking New Project...")
        page.click("text=Nuovo Progetto")

        # Wait for Wizard
        page.wait_for_timeout(500)
        page.wait_for_selector("text=Identità Aziendale", timeout=5000)

        # Verify Save Draft Button exists (only for logged in users)
        page.wait_for_selector("text=Salva Bozza", timeout=5000)

        # 5. Verify Input Bug Fix (Step 2 - Revenue)
        print("Navigating to Step 2 (Revenue)...")
        # Step 0 -> 1 -> 2
        page.click("text=Prosegui") # To Step 1
        page.wait_for_timeout(500)
        page.click("text=Prosegui") # To Step 2
        page.wait_for_timeout(500)

        # Verify Revenue Input
        # Find the input for Base Price (initially 49)
        # Note: locators might need adjustment based on actual DOM
        # InputGroup label="Prezzo/ARPU (€)"
        # We look for the input inside that group.

        # Robust locator strategy:
        # Find the label "Prezzo/ARPU (€)" and get the input inside its parent/following sibling.
        # Based on code: InputGroup renders label then children.
        # <InputGroup label="Prezzo/ARPU (€)"><input ... /></InputGroup>
        # So we can look for the label text, go up to the container, and find the input.

        # We can use Playwright's locator chaining.
        # locator('text="Prezzo/ARPU (€)"').locator('..').locator('input') might work if structure permits.
        # Or just use the nth input on the page if we know the order.
        # But let's try to be specific.

        # Find the input that *had* value 49 initially to identify it, but don't bake that into the locator for later checks.
        # Actually, let's just find the input associated with "Prezzo/ARPU (€)".

        # We can assume it's the first input after the text "Prezzo/ARPU (€)"
        # But let's try identifying it by the initial value 49 just to GET a handle, but we need to verify if the handle stays valid if the selector doesn't match.
        # Playwright Locators are lazy. If I reuse `price_input` defined by `value='49'`, it will fail when value changes.

        # Better: Locate by surrounding text.
        # There is a label "Prezzo/ARPU (€)".
        # The input is close to it.
        # Let's grab the input relative to the label.
        # In the DOM, the InputGroup puts label and input in a div.
        # Simple locator strategy: First numeric input on the page (Price is usually the first number)
        # Note: Step 2 has Name (text), Price (number), Growth (number).
        price_input_locator = page.locator("input[type='number']").first

        print("Waiting for input...")
        price_input_locator.wait_for(timeout=5000)

        initial_val = price_input_locator.input_value()
        print(f"Initial value: {initial_val}")

        if initial_val == "49":
            print("Found correct input.")
            price_input_locator.fill("100")

            # Click away
            page.click("body")
            page.wait_for_timeout(500)

            # Check value again using the SAME locator (which is structure based, not value based)
            final_val = price_input_locator.input_value()
            if final_val == "100":
                print("SUCCESS: Input value retained as 100.")
            else:
                print(f"FAILURE: Input value reverted to {final_val}.")
        else:
            print(f"Could not find input with value 49. Found {initial_val} instead.")

        # Take final verification screenshot
        page.screenshot(path="verification/4_input_fix_verification.png")
        print("Screenshot 4 taken: Input Verification")

        browser.close()

if __name__ == "__main__":
    verify_app()
