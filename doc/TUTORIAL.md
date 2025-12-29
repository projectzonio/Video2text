# Setting Up a Minecraft Java Server on Hostinger VPS

**Prerequisites:**
*   A [Hostinger Account](https://www.hostinger.com/minecraft-server-hosting) with a purchased VPS plan (Game Panel 1 recommended).
*   Minecraft Java Edition installed on your local machine.

---

### Step 1: Plan Selection & VPS Initialization
1.  Navigate to the [Hostinger Minecraft Hosting page](https://www.hostinger.com/minecraft-server-hosting) and select a VPS plan plan based on your needs (4GB RAM is recommended for small groups).
2.  Log in to your Hostinger account and click the **VPS** tab in the top navigation.
3.  Click the **Setup** button on your pending order.
4.  **Region Selection:** Select the server location geographically closest to your player base to minimize lag.
5.  **Credentials:** Create a secure password for the Game Panel.
    *   *Note:* This password is distinct from your main Hostinger account password.

![Reference Image: Hostinger VPS Setup Screen]

### Step 2: Creating the Minecraft Instance
1.  From the VPS Overview page, click the purple **Manage panel** button.
    ![Reference Image: VPS Dashboard Manage Panel Button]
2.  Log in to the Game Panel using the credentials you created in Step 1.
3.  Click **Create Instance**.
4.  Select **Minecraft Java Edition** from the application list.
5.  Under settings, ensure you select **Update and Start Always** to handle auto-restarts and updates automatically.
6.  Click **Create Instance** and wait for the process to initialize.
7.  **EULA Acceptance:**
    *   When the status bar reads "Waiting for user input," click the instance name.
    *   Click **Manage**.
    *   A popup will appear asking to accept the Minecraft EULA. Click **Accept**.

![Reference Image: Game Panel Instance Creation]

### Step 3: Connecting to the Server
1.  On the instance dashboard, locate the **Connection Info** section.
2.  Copy the **Primary Endpoint** (Format: `IP_Address:Port`).
3.  Launch **Minecraft Java Edition** on your computer.
4.  Navigate to **Multiplayer** -> **Direct Connection** (or **Add Server**).
5.  Paste the endpoint address you copied and click **Join Server**.

![Reference Image: Minecraft Connection Screen]

### Step 4: Installing Mods/Plugins (Spigot)
To add custom features like plugins to your server, you need to switch to Spigot.

1.  Stop the server using the **Stop** button in the dashboard.
2.  In the left sidebar, navigate to **Configuration** -> **Server and Startup**.
3.  Find the **Server Type** dropdown and change it from "Official" to **Spigot**.
4.  The menu will refresh, adding a **Plugins** tab to the left sidebar.
5.  Click **Plugins**, search for your desired add-on (e.g., "Mob Heads"), and click **Install**.

![Reference Image: Plugin Installation Menu]

---

### Troubleshooting & Commands

#### Common Issues
*   **"Server responded with an invalid server key":** Ensure your Minecraft client version matches the server version. If you are launching the server locally, ensure you are using the `.jar` file rather than the `.exe`.
*   **"Connection Refused":** Check your firewall settings to ensure Java/Minecraft is allowed. Try connecting via a different network to rule out local router issues.

#### Whitelisting Players
If your server is private, players may see "You are not whitelisted." Use one of the following methods to add them:

**Method 1: Via Console (in Game Panel)**
Type the following commands in the console input:
```bash
whitelist on
whitelist add [player_name]
whitelist list
```

**Method 2: Via In-Game Chat (requires Operator status)**
```bash
/whitelist on
/whitelist add [player_name]
```
