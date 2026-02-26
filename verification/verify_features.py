
import os
import time
from playwright.sync_api import sync_playwright

def verify_sidebar_and_opportunities():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.set_viewport_size({"width": 1280, "height": 800}) # Ensure LG breakpoint for sidebar

        try:
            page.goto("http://localhost:3000", timeout=10000)
        except Exception as e:
            print(f"Error connecting to server: {e}")
            return

        # Login
        page.click("text=Accedi per Iniziare")
        page.wait_for_timeout(1500)

        # Verify Sidebar presence
        print("Verifying Sidebar...")
        # Sidebar has "Navigazione" and "Scenari" headers
        if page.locator("text=Navigazione").is_visible():
            print("SUCCESS: Sidebar visible.")
        else:
            print("FAILURE: Sidebar not visible.")

        page.screenshot(path="verification/7_sidebar.png")

        # Verify Scenario Switcher in Sidebar
        print("Verifying Scenario Switcher...")
        # Look for select element with value 's1'
        if page.locator("select").first.is_visible():
             print("SUCCESS: Scenario dropdown visible.")

        # Verify Opportunities in Step 8
        print("Navigating to Step 8 (Finance)...")

        # Click by index (Step 8 is the 9th button, index 8)
        print("Clicking Sidebar Button by Index...")
        page.locator("div").filter(has_text="Navigazione").last.locator("button").nth(8).click(force=True)

        # Wait for the content to update
        print("Waiting for Step 8 content...")
        try:
            # "Opportunità Suggerite" is hardcoded in Step 8
            page.wait_for_selector("text=Opportunità Suggerite", timeout=5000)
            print("SUCCESS: Step 8 content loaded.")
        except Exception as e:
            print("Content not found. Taking screenshot.")
            page.screenshot(path="verification/debug_navigation_failed.png")
            raise e

        # Verify Dynamic Content
        print("Verifying Opportunities...")
        # Check for specific opportunity names
        try:
            page.wait_for_selector("text=Fondo di Garanzia PMI", timeout=5000)
            print("SUCCESS: 'Fondo di Garanzia PMI' found.")
        except Exception as e:
            print(f"FAILURE: Opportunities not rendered. Error: {e}")

        # Check for Region specific logic (Default is Lombardia)
        if page.locator("text=Tech Fast Lombardia").is_visible():
             print("SUCCESS: Regional grant 'Tech Fast Lombardia' found.")

        page.screenshot(path="verification/8_opportunities.png")
        print("Screenshot 8 taken: Opportunities")

        browser.close()

if __name__ == "__main__":
    verify_sidebar_and_opportunities()
