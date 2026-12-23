# MyTaxManager

MyTaxManager is an Angular web app for creating and managing invoices. The initial version is designed for browser use without a backend: data is stored locally in the browser.

## Features

- Customer directory and issuer details.
- Invoices with a number, date, service or expense lines, amounts, notes, and footer.
- Automatic total calculation and document preview.
- Reusable note and footer text snippets.
- Excel (`.xlsx`) download.
- Browser printing with the option to save as PDF.
- JSON backup export and restore.
- The app does not automatically calculate other tax obligations.
- The app currently supports only Italian language.

## Requirements

- [Node.js](https://nodejs.org/en/download) with npm, which is included in the Node.js installation.
- [Tailscale](https://tailscale.com/download) installed on the computer hosting the app and on each device that accesses it.

## Run on your computer

To run the app only on the computer:

On macOS or Linux:

```bash
npm install
npm start
```

On Windows PowerShell:

```powershell
npm.cmd install
npm.cmd start
```

Open <http://localhost:4200/>. Stop Angular with `Ctrl+C` in the terminal.

## Private phone access with Tailscale

Tailscale Serve makes the local server available only to authorized devices on the private Tailscale network. You do not need to open router ports or publish the app to the public Internet.

### Initial setup

1. Install Tailscale on the computer and sign in.
2. Invite the intended user to your Tailscale network with their own account. Do not share one Tailscale account between people.
3. On the phone, install Tailscale, sign in with the invited account, and enable the VPN connection. You can configure automatic reconnection so the user can normally open the app directly in the browser.
4. Prevent the hosting computer from going to sleep while the app needs to be available.

If your Tailscale network contains other devices, review its access rules before inviting another user. Restrict access to the computer hosting the app if the user should not be able to reach other devices.

### Start the app and Tailscale Serve

Find the computer's full Tailscale hostname (for example, `computer-name.network-name.ts.net`) in the Tailscale app or admin console. Replace the example hostname below with the exact one shown for your computer.

In the first terminal, from the project directory, start Angular and allow that hostname:

```bash
npm start -- --host 127.0.0.1 --allowed-hosts computer-name.network-name.ts.net
```

In a second terminal, start Tailscale Serve and point it to Angular's local port:

```bash
tailscale serve 4200
```

Follow any prompt to enable HTTPS certificates and don't enable Tailscale Funnel. Tailscale will display a private address similar to `https://computer-name.network-name.ts.net`. Keep both terminal processes running while the app is in use.

On a phone connected to Tailscale, open that address in the browser and bookmark it. The user can then open the bookmark; Tailscale does not normally need to be opened each time, but the VPN connection must remain active. If Angular reports that the host is not allowed, check that the value passed to `--allowed-hosts` exactly matches the address shown by Tailscale Serve.

### Local data and backups

Invoices, the customer directory, and settings are stored in the browser on the device where they are entered. They are not synchronized with the computer or other phones. Each invoice keeps a copy of the issuer and customer details used when it was created.

Keep using the same Tailscale address and browser on the phone: local browser data is separated by site and browser. `localhost`, a Wi-Fi address, and the Tailscale address each have separate storage. Export a backup periodically from the **Invoices** section and keep it outside the browser.

The computer must stay awake and connected to Tailscale, with Angular and Tailscale Serve running. This setup is suitable for testing and light personal use; it uses Angular's development server. Hosting a production build later would make the app available without relying on this computer.

## Production build

```bash
npm run build
```

Build output is written to `dist/`.
The app currently uses Angular's development server and is not configured for production deployment.
