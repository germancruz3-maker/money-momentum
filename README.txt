MONEY MOMENTUM — ANDROID INSTALLABLE PWA

WHAT THIS IS
This is a Progressive Web App (PWA). Once hosted on an HTTPS website, it can be installed on Android from Chrome and opens like a normal app.

FEATURES
- Rotating motivation quote each time the app opens
- Daily review reminder
- Dashboard and financial-health score
- Income and paycheck tracking
- Pay-stub photo capture and optional in-browser OCR suggestions
- Spending tracker
- Bills and savings goals
- Purchase affordability analyzer
- Suggested paycheck allocation
- Backup export/import
- Offline core app after first load

HOW TO TEST ON A COMPUTER
1. Open a terminal in this folder.
2. Run: python -m http.server 8000
3. Open: http://localhost:8000

HOW TO PUT IT ON ANDROID
The simplest free approach is GitHub Pages:
1. Create a GitHub repository.
2. Upload every file and folder from this package.
3. In repository Settings > Pages, publish from the main branch/root.
4. Open the resulting HTTPS address in Chrome on Android.
5. Tap Chrome menu > Add to Home screen or Install app.

IMPORTANT LIMITATIONS
- The OCR feature suggests values from an image; always compare them with the original pay stub.
- Reliable reminders while the app is completely closed require a push-notification service or a native Android wrapper. This version provides in-app reminders and can request browser notifications.
- Data is saved only in the browser on the device unless you export a backup.
- Do not use OCR on highly sensitive documents on a shared or untrusted device.

NEXT NATIVE STEP
These same files can be wrapped with Capacitor or PWABuilder to create a signed APK/AAB for Google Play without rebuilding the user interface.
