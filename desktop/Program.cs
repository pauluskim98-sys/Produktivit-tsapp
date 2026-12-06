using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    private static readonly Uri Home = new("http://127.0.0.1:3000/lifemap");

    [STAThread]
    private static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        var checkOnly = args.Contains("--check");
        var outcome = checkOnly ? 1 : 0;
        using var window = new Form
        {
            Text = "Lifemap",
            Size = new Size(1280, 850),
            WindowState = checkOnly ? FormWindowState.Normal : FormWindowState.Maximized,
            MinimumSize = new Size(700, 480),
            StartPosition = FormStartPosition.CenterScreen,
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            ShowInTaskbar = !checkOnly,
            Opacity = checkOnly ? 0 : 1,
        };
        var paper = Color.FromArgb(238, 242, 237);
        window.BackColor = paper;
        using var content = new Panel { Dock = DockStyle.Fill, BackColor = paper };
        window.Controls.Add(content);
        using var startup = new TableLayoutPanel
        {
            BackColor = paper, Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3,
        };
        startup.RowStyles.Add(new RowStyle(SizeType.Percent, 50));
        startup.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        startup.RowStyles.Add(new RowStyle(SizeType.Percent, 50));
        using var message = new Label
        {
            Text = "LifeMap wird geöffnet …", AutoSize = true, Anchor = AnchorStyles.None,
            ForeColor = Color.FromArgb(40, 56, 46), Padding = new Padding(12),
        };
        using var retry = new Button
        {
            Text = "Erneut versuchen", AutoSize = true, Anchor = AnchorStyles.Top, Visible = false,
        };
        startup.Controls.Add(message, 0, 1);
        startup.Controls.Add(retry, 0, 2);
        content.Controls.Add(startup);
        using var menu = new MenuStrip();
        using var account = new ToolStripMenuItem("Konto");
        using var online = new ToolStripMenuItem("Mit Google online öffnen …") { Enabled = false };
        using var local = new ToolStripMenuItem("Lokale LifeMap öffnen") { Enabled = false };
        account.DropDownItems.AddRange(new[] { online, local });
        menu.Items.Add(account);
        window.MainMenuStrip = menu;
        window.Controls.Add(menu);

        WebView2? view = null;
        Uri? onlineOrigin = null;
        Uri destination = Home;
        string? addressFile = null;
        using var navigationTimer = new System.Windows.Forms.Timer { Interval = 30000 };

        void Navigate(Uri uri)
        {
            destination = uri;
            navigationTimer.Stop();
            navigationTimer.Start();
            view?.CoreWebView2?.Navigate(uri.AbsoluteUri);
        }

        online.Click += (_, _) =>
        {
            string previous = "";
            try { if (addressFile != null && File.Exists(addressFile)) previous = File.ReadAllText(addressFile); }
            catch (IOException) { }
            var origin = AskForOrigin(window, previous);
            if (origin == null) return;
            onlineOrigin = origin;
            try { if (addressFile != null) File.WriteAllText(addressFile, origin.GetLeftPart(UriPartial.Authority)); }
            catch (IOException) { }
            Navigate(new Uri(origin, "/lifemap"));
        };
        local.Click += (_, _) => Navigate(Home);

        void ShowFailure(string reason)
        {
            navigationTimer.Stop();
            if (window.IsDisposed) return;
            if (checkOnly) { window.Close(); return; }
            if (view != null) view.Visible = false;
            message.Text = reason;
            startup.Visible = true;
            startup.BringToFront();
            retry.Visible = true;
        }

        async Task OpenAsync()
        {
            retry.Visible = false;
            message.Text = "LifeMap wird geöffnet …";
            startup.Visible = true;
            view?.Dispose();
            view = null;
            try
            {
                var project = FindProject();
                await EnsureServerAsync(project);
                if (window.IsDisposed) return;

                var browser = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = paper, Visible = false };
                view = browser;
                content.Controls.Add(browser);
                startup.BringToFront();
                var profile = Path.Combine(project, "data", "desktop", "webview");
                addressFile = Path.Combine(project, "data", "desktop", "online-origin.txt");
                var options = new CoreWebView2EnvironmentOptions { AreBrowserExtensionsEnabled = false };
                var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile, options: options)
                    .WaitAsync(TimeSpan.FromSeconds(30));
                if (window.IsDisposed) return;
                await browser.EnsureCoreWebView2Async(environment).WaitAsync(TimeSpan.FromSeconds(30));
                if (window.IsDisposed) return;

                var core = browser.CoreWebView2;
                core.Settings.AreDevToolsEnabled = false;
                core.NavigationStarting += (_, e) =>
                {
                    if (IsLocal(e.Uri))
                    {
                        e.Cancel = destination != Home;
                        return;
                    }
                    if (destination != Home && onlineOrigin != null && SameOrigin(e.Uri, onlineOrigin))
                    {
                        var uri = new Uri(e.Uri);
                        if (uri.AbsolutePath == "/login" && !uri.Query.Contains("desktop=", StringComparison.Ordinal))
                        {
                            e.Cancel = true;
                            var login = new UriBuilder(uri);
                            login.Query = string.IsNullOrEmpty(uri.Query) ? "desktop=1" : uri.Query.TrimStart('?') + "&desktop=1";
                            window.BeginInvoke(() => core.Navigate(login.Uri.AbsoluteUri));
                        }
                        return;
                    }
                    e.Cancel = true;
                    if (e.IsUserInitiated) OpenLink(e.Uri);
                };
                core.NewWindowRequested += (_, e) =>
                {
                    e.Handled = true;
                    if (e.IsUserInitiated) OpenLink(e.Uri);
                };
                core.ProcessFailed += (_, e) =>
                {
                    if (e.ProcessFailedKind is CoreWebView2ProcessFailedKind.BrowserProcessExited or
                        CoreWebView2ProcessFailedKind.RenderProcessExited)
                        ShowFailure("Die Anzeige von LifeMap wurde unterbrochen.");
                };
                core.NavigationCompleted += (_, e) =>
                {
                    if (!e.IsSuccess && e.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
                    navigationTimer.Stop();
                    if (e.IsSuccess)
                    {
                        var firstDisplay = !browser.Visible;
                        browser.Visible = true;
                        startup.Visible = false;
                        if (!checkOnly && firstDisplay && !menu.ContainsFocus)
                        {
                            browser.Select();
                            if (Form.ActiveForm == window) browser.Focus();
                        }
                    }
                    if (checkOnly)
                    {
                        var layoutFits = content.Top >= menu.Bottom && browser.Bounds == content.ClientRectangle;
                        outcome = e.IsSuccess && layoutFits && core.DocumentTitle.StartsWith("Lifemap", StringComparison.Ordinal) ? 0 : 1;
                        window.Close();
                    }
                    else if (!e.IsSuccess)
                    {
                        ShowFailure("Der Kalender konnte nicht geladen werden.");
                    }
                };
                online.Enabled = local.Enabled = true;
                navigationTimer.Start();
                core.Navigate(destination.AbsoluteUri);
            }
            catch (Exception e)
            {
                ShowFailure(e is TimeoutException
                    ? "LifeMap hat beim Start zu lange gebraucht."
                    : e.Message);
            }
        }

        navigationTimer.Tick += (_, _) => ShowFailure("Der Kalender hat beim Laden zu lange gebraucht.");
        retry.Click += async (_, _) => await OpenAsync();
        window.Shown += async (_, _) => await OpenAsync();
        Application.Run(window);
        return outcome;
    }

    private static string FindProject()
    {
        for (var folder = new DirectoryInfo(AppContext.BaseDirectory); folder != null; folder = folder.Parent)
        {
            if (File.Exists(Path.Combine(folder.FullName, "Start-Lifemap.ps1"))) return folder.FullName;
        }
        throw new InvalidOperationException("Die Startdatei von LifeMap fehlt.");
    }

    private static async Task EnsureServerAsync(string project)
    {
        var powershell = Path.Combine(Environment.SystemDirectory, "WindowsPowerShell", "v1.0", "powershell.exe");
        var start = new ProcessStartInfo(powershell)
        {
            WorkingDirectory = project,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardError = true,
        };
        foreach (var argument in new[] { "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File",
            Path.Combine(project, "Start-Lifemap.ps1"), "-CheckOnly" })
            start.ArgumentList.Add(argument);

        using var process = Process.Start(start) ?? throw new InvalidOperationException("LifeMap konnte nicht gestartet werden.");
        var errorTask = process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();
        var error = await errorTask;
        if (process.ExitCode == 0) return;

        var reason = error.Split('\n').FirstOrDefault(line => !string.IsNullOrWhiteSpace(line))?.Trim();
        throw new InvalidOperationException(reason ?? "Der lokale LifeMap-Dienst konnte nicht gestartet werden.");
    }

    private static bool IsLocal(string address) =>
        SameOrigin(address, Home);

    private static bool SameOrigin(string address, Uri origin) =>
        Uri.TryCreate(address, UriKind.Absolute, out var uri) &&
        uri.Scheme == origin.Scheme && uri.Host == origin.Host && uri.Port == origin.Port;

    private static Uri? AskForOrigin(IWin32Window owner, string previous)
    {
        using var dialog = new Form
        {
            Text = "LifeMap online öffnen", AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink,
            StartPosition = FormStartPosition.CenterParent, FormBorderStyle = FormBorderStyle.FixedDialog,
            MinimizeBox = false, MaximizeBox = false, ShowInTaskbar = false,
        };
        using var layout = new FlowLayoutPanel
        {
            AutoSize = true, WrapContents = false, FlowDirection = FlowDirection.TopDown, Padding = new Padding(12),
        };
        using var label = new Label { Text = "HTTPS-Adresse deiner Online-LifeMap", AutoSize = true };
        using var address = new TextBox { Text = previous, Width = 340 };
        using var open = new Button { Text = "Öffnen", AutoSize = true };
        Uri? origin = null;
        open.Click += (_, _) =>
        {
            if (!Uri.TryCreate(address.Text.Trim(), UriKind.Absolute, out var parsed) || parsed.Scheme != "https" ||
                !string.IsNullOrEmpty(parsed.UserInfo) || !string.IsNullOrEmpty(parsed.Query) ||
                !string.IsNullOrEmpty(parsed.Fragment) || parsed.AbsolutePath != "/")
            {
                MessageBox.Show(dialog, "Gib die HTTPS-Adresse ohne Pfad ein.", "LifeMap");
                return;
            }
            origin = parsed;
            dialog.DialogResult = DialogResult.OK;
        };
        layout.Controls.AddRange(new Control[] { label, address, open });
        dialog.Controls.Add(layout);
        dialog.AcceptButton = open;
        return dialog.ShowDialog(owner) == DialogResult.OK ? origin : null;
    }

    private static void OpenLink(string address)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https")) return;
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true }); }
        catch (Exception) { MessageBox.Show("Der Link konnte nicht geöffnet werden.", "Lifemap"); }
    }
}
