// SPDX-License-Identifier: GPL-2.0-or-later
#include "doctest/doctest.h"
#include "Periods.hpp"

using namespace sb;

namespace {
PeriodConfig soccer() {
    PeriodConfig c;
    c.regulationPeriods = 2;
    c.regulationDuration = minutes(45);
    c.overtimePeriods = 2;
    c.overtimeDuration = minutes(15);
    c.continuousDisplay = true;
    return c;
}
} // namespace

TEST_CASE("default labels are numbers then OT, OT2, ...") {
    PeriodConfig c;
    c.regulationPeriods = 4;
    c.regulationDuration = minutes(10);
    c.overtimePeriods = kUnlimited;
    c.overtimeDuration = minutes(5);
    Periods p;
    p.configure(c);
    CHECK(p.index() == 1);
    CHECK(p.label() == "1");
    for (int i = 0; i < 4; ++i) CHECK(p.next());
    CHECK(p.isOvertime());
    CHECK(p.overtimeNumber() == 1);
    CHECK(p.label() == "OT");
    CHECK(p.duration() == minutes(5));
    CHECK(p.next());
    CHECK(p.label() == "OT2");
    CHECK(p.hasNext()); // unlimited overtime
}

TEST_CASE("suffixes are appended to the period number") {
    PeriodConfig c = soccer();
    c.overtimePeriods = 3;
    c.regulationSuffix = "T";
    c.overtimeSuffix = "TS";
    Periods p;
    p.configure(c);
    CHECK(p.label() == "1T");
    p.next();
    CHECK(p.label() == "2T");
    p.next();
    CHECK(p.label() == "1TS");
    p.next();
    CHECK(p.label() == "2TS");
}

TEST_CASE("empty suffixes keep the defaults") {
    PeriodConfig c = soccer();
    c.overtimePeriods = 3;
    Periods p;
    p.configure(c);
    CHECK(p.label() == "1");
    p.next();
    CHECK(p.label() == "2");
    p.next();
    CHECK(p.label() == "OT");
    p.next();
    CHECK(p.label() == "OT2");
    p.next();
    CHECK(p.label() == "OT3");
}

TEST_CASE("suffixes are trimmed and length-limited") {
    CHECK(sanitizePeriodSuffix("  T \t") == "T");
    CHECK(sanitizePeriodSuffix("   ") == "");
    CHECK(sanitizePeriodSuffix("a,b") == "a,b");
    CHECK(sanitizePeriodSuffix("123456789") == "12345678");
    // Limit counts characters, not bytes: 8 two-byte characters are kept whole.
    CHECK(sanitizePeriodSuffix(
              "\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8") ==
          "\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8\xC3\xA8");
    PeriodConfig c = soccer();
    c.regulationSuffix = "  T  ";
    Periods p;
    p.configure(c);
    CHECK(p.label() == "1T");
}

TEST_CASE("legacy label lists convert to a common suffix") {
    using V = std::vector<std::string>;
    CHECK(suffixFromLegacyLabels(V{"1T", "2T"}) == "T");
    CHECK(suffixFromLegacyLabels(V{"1T", "2S"}) == "");
    CHECK(suffixFromLegacyLabels(V{"", "2T"}) == "T");
    CHECK(suffixFromLegacyLabels(V{"1TS", "2TS"}) == "TS");
    CHECK(suffixFromLegacyLabels(V{"OT", "OT2"}) == "");
    CHECK(suffixFromLegacyLabels(V{"T", "T"}) == "");
    CHECK(suffixFromLegacyLabels(V{"1\xC2\xB0", "2\xC2\xB0"}) == "\xC2\xB0");
    CHECK(suffixFromLegacyLabels(V{}) == "");
    CHECK(suffixFromLegacyLabels(V{"", ""}) == "");
}

TEST_CASE("bounds on next and prev") {
    Periods p;
    p.configure(soccer());
    CHECK_FALSE(p.hasPrev());
    CHECK_FALSE(p.prev());
    CHECK(p.setIndex(4));
    CHECK_FALSE(p.hasNext());
    CHECK_FALSE(p.next());
    CHECK(p.index() == 4);
    CHECK(p.prev());
    CHECK(p.index() == 3);
    CHECK_FALSE(p.setIndex(5));
    CHECK_FALSE(p.setIndex(0));
    CHECK(p.index() == 3);
}

TEST_CASE("continuous display offsets count-up periods") {
    Periods p;
    p.configure(soccer());
    CHECK(p.displayOffset() == 0);
    p.next();
    CHECK(p.displayOffset() == minutes(45));
    p.next();
    CHECK(p.displayOffset() == minutes(90));
    p.next();
    CHECK(p.displayOffset() == minutes(105));
    CHECK(p.durationOf(1) == minutes(45));
    CHECK(p.durationOf(4) == minutes(15));
}

TEST_CASE("no offset without continuous display, and at least one period") {
    PeriodConfig c = soccer();
    c.continuousDisplay = false;
    c.regulationPeriods = 0;
    Periods p;
    p.configure(c);
    CHECK(p.config().regulationPeriods == 1);
    p.next();
    CHECK(p.displayOffset() == 0);
}
