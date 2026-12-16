import Foundation
import Capacitor

/* ☁️ EVCloud: keeps a Play now family's towns in their own iCloud (iCloud key-value storage),
   so every iPad and iPhone signed in to the same Apple ID has the same towns. No account needed,
   and nothing is sent to EarnVille: it's the family's own iCloud. The game (play.html) uses it as
   Capacitor.Plugins.EVCloud: status(), get({key}), set({key, value}), and a "change" event. */
@objc(EVCloudPlugin)
public class EVCloudPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EVCloudPlugin"
    public let jsName = "EVCloud"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)
    ]
    private let store = NSUbiquitousKeyValueStore.default

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(changedElsewhere(_:)),
            name: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: store)
        store.synchronize()
    }

    @objc func changedElsewhere(_ note: Notification) {
        notifyListeners("change", data: [:])
    }

    // available: signed in to iCloud on this device
    @objc func status(_ call: CAPPluginCall) {
        call.resolve(["available": FileManager.default.ubiquityIdentityToken != nil])
    }

    @objc func get(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else { call.reject("key needed"); return }
        store.synchronize()
        if let value = store.string(forKey: key) { call.resolve(["value": value]) } else { call.resolve([:]) }
    }

    @objc func set(_ call: CAPPluginCall) {
        guard let key = call.getString("key"), let value = call.getString("value") else { call.reject("key and value needed"); return }
        store.set(value, forKey: key)
        store.synchronize()
        call.resolve()
    }
}

/* The app's main screen, with EVCloud added (Main.storyboard points here instead of the plain CAPBridgeViewController). */
class EVBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(EVCloudPlugin())
    }
}
