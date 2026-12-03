// SPDX-License-Identifier: GPL-2.0-or-later
#include <obs-frontend-api.h>
#include <obs-module.h>

#include <QMainWindow>
#include <QPointer>
#include <QTimer>

#include <filesystem>
#include <memory>
#include <optional>
#include <system_error>

#include "AtomicFile.hpp"
#include "BindingStore.hpp"
#include "ClockDriver.hpp"
#include "FieldSinks.hpp"
#include "DockGrab.hpp"
#include "FileOutput.hpp"
#include "GlobalSettings.hpp"
#include "Hotkeys.hpp"
#include "MatchJson.hpp"
#include "MatchStateSaver.hpp"
#include "ObsWebSocketRegistry.hpp"
#include "PluginState.hpp"
#include "ScoreboardDock.hpp"
#include "SelfTest.hpp"
#include "SportCatalog.hpp"
#include "UpdateChecker.hpp"
#include "VendorApi.hpp"
#include "WebServer.hpp"
#include "plugin-support.h"

OBS_DECLARE_MODULE()
OBS_MODULE_USE_DEFAULT_LOCALE(PLUGIN_NAME, "en-US")

namespace {

constexpr const char* kDockId = "obs-scoreboard-dock";
// Used only when settings.json names a sport that no longer exists; the user chooses the sport in
// the match settings.
constexpr const char* kFallbackSport = "futsal";

// OBS destroys the dock before obs_module_unload: every Qt object held globally is a
// QPointer, so a late access finds null instead of freed memory.
QPointer<ClockDriver> g_driver;
QPointer<FieldSinks> g_sinks;
QPointer<FileOutput> g_fileOutput;
QPointer<UpdateChecker> g_updateChecker;
QPointer<MatchStateSaver> g_saver;
QPointer<ScoreboardDock> g_dock;
QPointer<Hotkeys> g_hotkeys;
QPointer<VendorApi> g_vendorApi;
QPointer<WebServer> g_web;
std::unique_ptr<ObsWebSocketRegistry> g_vendorRegistry;
GlobalSettings g_settings;
std::unique_ptr<BindingStore> g_bindings;
// The YouTube chapter reference, kept separately and NOT overwritten on STOPPED, so the chapters
// can still be exported right after going offline. A recording started after a stream must not
// move the stream base (and the other way round).
std::optional<sb::Micros> g_streamStart;
std::optional<sb::Micros> g_recordingStart;
// After EXIT OBS has already cleared the frontend callbacks; removing ours would log an error.
bool g_exited = false;

// The selftest and check-obs-load.ps1 must not find a modal dialog: they set one of these.
bool pickerSuppressed() {
    return qEnvironmentVariableIsSet("OBS_SCOREBOARD_SELFTEST") ||
           qEnvironmentVariableIsSet("OBS_SCOREBOARD_NO_PICKER");
}

void tearDown() {
    delete g_updateChecker.data(); // aborts a request in flight and joins its thread
    selftest::stop();              // the video callback must go before the driver and sinks
    delete g_saver.data();         // before the driver it listens to
    delete g_fileOutput.data();    // before the driver it listens to
    delete g_web.data();           // before the api and the driver it serves
    delete g_vendorApi.data();     // calls VendorRegistry::unregisterAll()
    g_vendorRegistry.reset();
    if (g_driver) g_driver->shutdown();
    g_bindings.reset(); // unregisters its save callback before the hotkeys and sinks go
    delete g_hotkeys.data();
    delete g_sinks.data();
    delete g_driver.data();
}

void onFrontendEvent(enum obs_frontend_event event, void*) {
    switch (event) {
    case OBS_FRONTEND_EVENT_SCENE_COLLECTION_CLEANUP:
        // After the left collection was saved (CHANGING comes before the save); the next
        // collection's bindings are restored by BindingStore on load.
        if (g_sinks) g_sinks->unbindAll();
        break;
    case OBS_FRONTEND_EVENT_SCENE_COLLECTION_CHANGED:
        // After "Duplicate" every source has a new uuid and no CLEANUP/load happened.
        if (g_sinks) g_sinks->refreshAll();
        break;
    case OBS_FRONTEND_EVENT_FINISHED_LOADING:
        selftest::maybeStart(g_driver, g_sinks, g_hotkeys);
        if (g_dock && !pickerSuppressed()) g_dock->offerSportChoice();
        if (g_dock && qEnvironmentVariableIsSet("OBS_SCOREBOARD_GRAB")) {
            // Development tool: renders the dock to PNG files (see DockGrab.hpp).
            const QString directory = qEnvironmentVariable("OBS_SCOREBOARD_GRAB");
            QTimer::singleShot(1500, g_dock.data(), [directory]() {
                if (g_driver) dockgrab::run(g_driver, g_sinks, directory);
            });
        }
        break;
    case OBS_FRONTEND_EVENT_STREAMING_STARTED:
        g_streamStart = ClockDriver::nowMicros();
        break;
    case OBS_FRONTEND_EVENT_RECORDING_STARTED:
        g_recordingStart = ClockDriver::nowMicros();
        break;
    case OBS_FRONTEND_EVENT_EXIT:
        g_exited = true;
        if (g_saver) g_saver->flush();
        tearDown(); // while Qt and libobs are both still alive
        break;
    default:
        break;
    }
}

} // namespace

MODULE_EXPORT const char* obs_module_name(void) {
    return "ScoreBoard for OBS";
}

MODULE_EXPORT const char* obs_module_description(void) {
    return obs_module_text("Plugin.Description");
}

// The previous session's match becomes previous-match.json before the saver can write: "Resume"
// then keeps working after the new session has already started the clock. Returns true only when
// the previous session left a match that is now previous-match.json (a session without activity
// writes none, and the older previous-match.json must not be taken for its match).
static bool rotateLastMatch() {
    const std::string last = moduleConfigPath("last-match.json");
    const std::string previous = moduleConfigPath("previous-match.json");
    if (last.empty() || previous.empty()) return false;
    std::error_code ec;
    const auto lastPath = std::filesystem::u8path(last);
    if (!std::filesystem::exists(lastPath, ec)) return false;
    std::filesystem::rename(lastPath, std::filesystem::u8path(previous), ec);
    if (ec) {
        obs_log(LOG_WARNING, "could not keep the previous match: %s", ec.message().c_str());
        return false;
    }
    return true;
}

// The match saved by the previous session, when it is readable and valid.
static std::optional<sb::MatchSnapshot> readPreviousMatch() {
    const auto content = readFile(moduleConfigPath("previous-match.json"));
    if (!content) return std::nullopt;
    std::string error;
    auto snapshot = sb::snapshotFromJson(*content, &error);
    if (!snapshot) obs_log(LOG_WARNING, "the previous match is unreadable: %s", error.c_str());
    return snapshot;
}

bool obs_module_load(void) {
    const bool previousSessionSaved = rotateLastMatch();
    g_settings.load();
    const sb::SportPreset* sport = sb::findSport(g_settings.prefs().lastSport);
    if (!sport) {
        obs_log(LOG_WARNING, "saved sport '%s' is unknown, using '%s'",
                g_settings.prefs().lastSport.c_str(), kFallbackSport);
        sport = sb::findSport(kFallbackSport);
    }
    if (!sport) {
        obs_log(LOG_ERROR, "built-in sport '%s' is missing", kFallbackSport);
        return false;
    }
    g_driver = new ClockDriver(sb::settingsForSport(g_settings.prefs(), *sport));
    // "When OBS starts": restore before anything listens, so the sinks, the file output, the dock,
    // the web page and the vendor clients all start from the restored match.
    bool restored = false;
    if (g_settings.prefs().startupMode == sb::StartupMode::RestorePrevious) {
        const auto snapshot = previousSessionSaved ? readPreviousMatch() : std::nullopt;
        if (sb::startupAction(g_settings.prefs().startupMode, previousSessionSaved,
                              snapshot.has_value()) == sb::StartupAction::Restore) {
            g_driver->replaceMatch(sb::MatchEngine::fromSnapshot(*snapshot));
            g_settings.setLastSport(snapshot->settings.sport.id);
            restored = true;
            obs_log(LOG_INFO, "restored the previous match (clock stopped)");
        } else {
            obs_log(LOG_INFO, "no previous match to restore, starting a new one");
        }
    }
    g_sinks = new FieldSinks();
    g_fileOutput = new FileOutput();
    g_saver = new MatchStateSaver(g_driver, moduleConfigPath("last-match.json"));
    // A restored match is saved again even if this session never touches it.
    if (restored) g_saver->armAndSave();
    g_hotkeys = new Hotkeys(g_driver, [](const sb::Command& command) {
        if (g_dock) g_dock->dispatch(command); // the dock may not exist yet, or any more
    });
    g_bindings = std::make_unique<BindingStore>(g_sinks, g_hotkeys);
    QObject::connect(g_driver, &ClockDriver::fieldsChanged, g_sinks, &FieldSinks::publish);
    QObject::connect(g_driver, &ClockDriver::fieldsChanged, g_fileOutput, &FileOutput::publish);
    g_sinks->publish(g_driver->fields());
    g_fileOutput->apply(g_settings.prefs());
    g_fileOutput->publish(g_driver->fields()); // an idle match emits no fieldsChanged

    auto* mainWindow = static_cast<QMainWindow*>(obs_frontend_get_main_window());
    auto* dock = new ScoreboardDock(g_driver, g_sinks, &g_settings, g_saver, mainWindow);
    if (!obs_frontend_add_dock_by_id(kDockId, obs_module_text("Dock.Title"), dock)) {
        delete dock;
        tearDown();
        obs_log(LOG_ERROR, "could not register the dock");
        return false;
    }
    g_dock = dock;
    dock->setFileOutput(g_fileOutput);
    dock->setStreamStartsProvider([]() { return StreamStarts{g_streamStart, g_recordingStart}; });
    obs_frontend_add_event_callback(onFrontendEvent, nullptr);
    // One check per OBS start, off the UI thread, and never during the automated runs (no network
    // from the selftest or the load check).
    // The checker always exists (the menu can ask for a manual check); only the automatic one
    // is optional.
    g_updateChecker = new UpdateChecker();
    dock->setUpdateChecker(g_updateChecker);
    if (g_settings.prefs().updateCheck && !pickerSuppressed())
        g_updateChecker->start(PLUGIN_VERSION);
    obs_log(LOG_INFO, "loaded (version %s)", PLUGIN_VERSION);
    return true;
}

// obs-websocket must be loaded before a vendor can register: obs_module_post_load runs after every
// module's load, and the plugin still works when obs-websocket is absent.
MODULE_EXPORT void obs_module_post_load(void) {
    if (!g_driver || !g_dock) return;
    g_vendorRegistry = std::make_unique<ObsWebSocketRegistry>();
    auto* api = new VendorApi(
        g_driver,
        [](const std::string& sportId) { return g_dock && g_dock->newMatchForSport(sportId); },
        g_vendorRegistry.get(), nullptr);
    // The api also serves the remote page, so it stays when obs-websocket is absent.
    if (api->start())
        obs_log(LOG_INFO, "obs-websocket vendor obs-scoreboard registered");
    else
        obs_log(LOG_INFO, "obs-websocket vendor unavailable (the plugin still works)");
    g_vendorApi = api;
    g_web = new WebServer(g_driver, api, &g_settings, nullptr);
    g_dock->setWebServer(g_web);
    if (!pickerSuppressed()) g_web->apply();
}

void obs_module_unload(void) {
    if (!g_exited) obs_frontend_remove_event_callback(onFrontendEvent, nullptr);
    tearDown(); // no-op when EXIT already ran
    obs_log(LOG_INFO, "unloaded");
}
