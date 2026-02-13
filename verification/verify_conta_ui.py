from playwright.sync_api import sync_playwright
import time

def verify_ui():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        try:
            page.goto("http://localhost:3000")
            time.sleep(5) # Wait for load

            # Check Title
            print(f"Page title: {page.title()}")

            # Check Branding
            conta_text = page.locator("text=CONTA").first
            if conta_text.is_visible():
                print("CONTA branding found.")
            else:
                print("CONTA branding NOT found.")

            # Check Advisor
            advisor = page.locator("text=Configurazione Societaria")
            if advisor.is_visible():
                print("Advisor found.")
            else:
                print("Advisor NOT found.")

            # Screenshot
            page.screenshot(path="verification/conta_ui.png", full_page=True)
            print("Screenshot saved to verification/conta_ui.png")

        except Exception as e:
            print(f"Error: {e}")
        finally:
            browser.close()

if __name__ == "__main__":
    verify_ui()
