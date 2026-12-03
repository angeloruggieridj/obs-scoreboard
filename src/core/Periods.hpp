// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once

#include <cstddef>
#include <string>
#include <vector>

#include "Types.hpp"

namespace sb {

struct PeriodConfig {
    int regulationPeriods = 1;
    Tenths regulationDuration = 0;
    int overtimePeriods = 0; // kUnlimited allowed
    Tenths overtimeDuration = 0;
    // Count-up sports whose shown time continues across periods (2nd half 45:00 -> 90:00).
    bool continuousDisplay = false;
    std::string regulationSuffix; // "T" shows 1T, 2T; empty shows 1, 2
    std::string overtimeSuffix;   // "TS" shows 1TS, 2TS; empty shows OT, OT2, ...
};

// Longest period suffix, in characters (UTF-8 code points).
constexpr std::size_t kMaxPeriodSuffix = 8;

// Trims spaces/tabs at both ends and cuts the text to kMaxPeriodSuffix characters.
std::string sanitizePeriodSuffix(const std::string& text);

// Converts a label list saved by 1.0/1.1 to a suffix: the common text that follows the number in
// every non-empty entry ("1T","2T" -> "T"), or empty when the entries do not share one. For
// overtime the entries are numbered from 1 as well, so the same rule applies to both lists.
std::string suffixFromLegacyLabels(const std::vector<std::string>& labels);

// Which period is being played. Index is 1-based across regulation and overtime.
class Periods {
public:
    void configure(PeriodConfig cfg);
    int index() const { return index_; }
    bool isOvertime() const { return index_ > cfg_.regulationPeriods; }
    int overtimeNumber() const { return isOvertime() ? index_ - cfg_.regulationPeriods : 0; }
    Tenths duration() const { return durationOf(index_); }
    Tenths durationOf(int index) const;
    Tenths displayOffset() const;
    std::string label() const;
    bool hasNext() const;
    bool hasPrev() const { return index_ > 1; }
    bool next();
    bool prev();
    bool setIndex(int index);
    const PeriodConfig& config() const { return cfg_; }

private:
    bool valid(int index) const;

    PeriodConfig cfg_;
    int index_ = 1;
};

} // namespace sb
