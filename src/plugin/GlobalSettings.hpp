// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once

#include <string>

#include "MatchEngine.hpp"
#include "PluginState.hpp"

// settings.json in the module's config folder. An unreadable file is logged and ignored.
class GlobalSettings {
public:
    void load();
    bool save();
    const sb::GlobalPrefs& prefs() const { return prefs_; }
    void setLastSport(std::string sportId);

    // Remembers these settings for their sport (team names excluded) and makes it the last sport.
    void rememberSettings(const sb::MatchSettings& settings);
    void setColors(std::string scoreColor, std::string foulColor);
    void setUpdateCheck(bool enabled);
    void setStartupMode(sb::StartupMode mode);
    void setComfortableDock(bool comfortable);
    // Accent colors of the two team cards ("" = the default blue / orange).
    void setTeamColors(std::string home, std::string away);
    // The border of the clock card as a progress bar of the period.
    void setPeriodBar(sb::PeriodBarMode mode, std::string color);
    // The color of the clock digits (optionally by the time left).
    void setClockColor(sb::ClockColorSettings settings);
    // The remote page: who may open it and on which port.
    void setRemote(sb::RemoteMode mode, int port);
    void setRemoteKeys(std::string viewKey, std::string controlKey);
    // Remembers the optional .txt output preferences (global; never in the scene collection).
    void setFileOutput(bool enabled, std::string dir);
    void setFileOutputEnabled(bool enabled);

private:
    sb::GlobalPrefs prefs_;
};
