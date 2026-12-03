// SPDX-License-Identifier: GPL-2.0-or-later
#include "Periods.hpp"

#include <utility>

namespace sb {

void Periods::configure(PeriodConfig cfg) {
    cfg_ = std::move(cfg);
    cfg_.regulationSuffix = sanitizePeriodSuffix(cfg_.regulationSuffix);
    cfg_.overtimeSuffix = sanitizePeriodSuffix(cfg_.overtimeSuffix);
    if (cfg_.regulationPeriods < 1) cfg_.regulationPeriods = 1;
    index_ = 1;
}

Tenths Periods::durationOf(int index) const {
    return index > cfg_.regulationPeriods ? cfg_.overtimeDuration : cfg_.regulationDuration;
}

Tenths Periods::displayOffset() const {
    if (!cfg_.continuousDisplay) return 0;
    Tenths offset = 0;
    for (int i = 1; i < index_; ++i) offset += durationOf(i);
    return offset;
}

std::string Periods::label() const {
    if (!isOvertime()) return std::to_string(index_) + cfg_.regulationSuffix;
    const int ot = overtimeNumber();
    if (!cfg_.overtimeSuffix.empty()) return std::to_string(ot) + cfg_.overtimeSuffix;
    return ot == 1 ? std::string("OT") : "OT" + std::to_string(ot);
}

std::string sanitizePeriodSuffix(const std::string& text) {
    std::size_t begin = 0;
    std::size_t end = text.size();
    while (begin < end && (text[begin] == ' ' || text[begin] == '\t')) ++begin;
    while (end > begin && (text[end - 1] == ' ' || text[end - 1] == '\t')) --end;
    std::size_t chars = 0;
    std::size_t cut = begin;
    while (cut < end) {
        // A UTF-8 continuation byte (10xxxxxx) does not start a new character.
        if ((static_cast<unsigned char>(text[cut]) & 0xC0U) != 0x80U) {
            if (chars == kMaxPeriodSuffix) break;
            ++chars;
        }
        ++cut;
    }
    return text.substr(begin, cut - begin);
}

std::string suffixFromLegacyLabels(const std::vector<std::string>& labels) {
    std::string common;
    bool found = false;
    for (std::size_t i = 0; i < labels.size(); ++i) {
        const std::string& entry = labels[i];
        if (entry.empty()) continue;
        const std::string number = std::to_string(i + 1);
        if (entry.compare(0, number.size(), number) != 0) return std::string();
        const std::string suffix = entry.substr(number.size());
        if (found && suffix != common) return std::string();
        common = suffix;
        found = true;
    }
    return sanitizePeriodSuffix(common);
}

bool Periods::valid(int index) const {
    if (index < 1) return false;
    if (cfg_.overtimePeriods == kUnlimited) return true;
    return index <= cfg_.regulationPeriods + cfg_.overtimePeriods;
}

bool Periods::hasNext() const {
    return valid(index_ + 1);
}

bool Periods::next() {
    return setIndex(index_ + 1);
}

bool Periods::prev() {
    return setIndex(index_ - 1);
}

bool Periods::setIndex(int index) {
    if (!valid(index)) return false;
    index_ = index;
    return true;
}

} // namespace sb
