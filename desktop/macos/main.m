#import <AppKit/AppKit.h>
#import <WebKit/WebKit.h>

@interface KavoraDelegate : NSObject <NSApplicationDelegate>
@property(nonatomic, strong) NSWindow *window;
@property(nonatomic, strong) WKWebView *webView;
@property(nonatomic, strong) NSTask *server;
@end

@implementation KavoraDelegate

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    (void)notification;
    [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
    [self startWorkspaceServer];

    WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
    self.webView = [[WKWebView alloc] initWithFrame:NSZeroRect configuration:configuration];
    NSWindowStyleMask style = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
        NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable;
    self.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 1440, 940)
        styleMask:style backing:NSBackingStoreBuffered defer:NO];
    self.window.title = @"Kavora · Restaurant operations";
    self.window.minSize = NSMakeSize(1050, 700);
    self.window.contentView = self.webView;
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
    [self loadWorkspaceWhenReady:0];
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {
    (void)sender;
    return YES;
}

- (void)applicationWillTerminate:(NSNotification *)notification {
    (void)notification;
    if (self.server.isRunning) [self.server terminate];
}

- (void)startWorkspaceServer {
    NSString *resources = NSBundle.mainBundle.resourcePath;
    NSString *node = [resources stringByAppendingPathComponent:@"node"];
    NSString *entry = [resources stringByAppendingPathComponent:@"server.js"];
    if (![[NSFileManager defaultManager] isExecutableFileAtPath:node] ||
        ![[NSFileManager defaultManager] fileExistsAtPath:entry]) return;

    NSArray<NSURL *> *directories = [[NSFileManager defaultManager]
        URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask];
    NSString *legacySupport = [[directories.firstObject URLByAppendingPathComponent:@"RestraERP" isDirectory:YES] path];
    NSString *kavoraSupport = [[directories.firstObject URLByAppendingPathComponent:@"Kavora" isDirectory:YES] path];
    NSString *support = [[NSFileManager defaultManager] fileExistsAtPath:legacySupport] ? legacySupport : kavoraSupport;
    [[NSFileManager defaultManager] createDirectoryAtPath:support
        withIntermediateDirectories:YES attributes:nil error:nil];

    self.server = [NSTask new];
    self.server.executableURL = [NSURL fileURLWithPath:node];
    self.server.arguments = @[entry];
    self.server.currentDirectoryURL = [NSURL fileURLWithPath:resources];
    NSMutableDictionary *environment = [NSProcessInfo.processInfo.environment mutableCopy];
    environment[@"HOST"] = @"0.0.0.0";
    environment[@"PORT"] = @"4173";
    environment[@"KAVORA_DATA_DIR"] = support;
    self.server.environment = environment;
    @try {
        [self.server launchAndReturnError:nil];
    } @catch (NSException *exception) {
        NSLog(@"Could not start the Kavora service: %@", exception.reason);
    }
}

- (void)loadWorkspaceWhenReady:(NSUInteger)attempt {
    NSURL *url = [NSURL URLWithString:@"http://127.0.0.1:4173"];
    NSURLRequest *request = [NSURLRequest requestWithURL:url
        cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:2];
    [[[NSURLSession sharedSession] dataTaskWithRequest:request
        completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
            (void)data;
            if ([response isKindOfClass:NSHTTPURLResponse.class] &&
                ((NSHTTPURLResponse *)response).statusCode < 500) {
                dispatch_async(dispatch_get_main_queue(), ^{
                    [self.webView loadRequest:[NSURLRequest requestWithURL:url]];
                });
                return;
            }
            if (attempt >= 40) {
                dispatch_async(dispatch_get_main_queue(), ^{
                    NSString *html = @"<html><body style='font:16px -apple-system;padding:48px;color:#253832'><h2>Workspace service did not start</h2><p>Quit Kavora, make sure port 4173 is available, then open the app again.</p></body></html>";
                    [self.webView loadHTMLString:html baseURL:nil];
                });
                return;
            }
            (void)error;
            dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.4 * NSEC_PER_SEC)),
                dispatch_get_main_queue(), ^{ [self loadWorkspaceWhenReady:attempt + 1]; });
        }] resume];
}

@end

int main(int argc, const char *argv[]) {
    (void)argc; (void)argv;
    @autoreleasepool {
        NSApplication *application = NSApplication.sharedApplication;
        KavoraDelegate *delegate = [KavoraDelegate new];
        application.delegate = delegate;
        [application run];
    }
    return 0;
}
