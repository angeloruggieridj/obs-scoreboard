// SPDX-License-Identifier: GPL-2.0-or-later
#include "doctest/doctest.h"
#include "MatchEngine.hpp"

#include <algorithm>
#include <limits>

using namespace sb;

namespace {
constexpr Micros sec(std::int64_t s) {
    return s * 1000000;
}
MatchEngine engineFor(const char* id) {
    return MatchEngine(MatchSettings::forSport(*findSport(id)));
}
std::string field(const MatchEngine& e, FieldId id) {
    return e.fields()[static_cast<std::size_t>(id)];
}
CommandResult run(MatchEngine& e, Command c, Micros now = 0) {
    return e.apply(c, now);
}
} // namespace

TEST_CASE("a new futsal match shows its starting values") {
    MatchEngine e = engineFor("futsal");
    CHECK(field(e, FieldId::Clock) == "20:00");
    CHECK(field(e, FieldId::Period) == "1");
    CHECK(field(e, FieldId::HomeName) == "HOME");
    CHECK(field(e, FieldId::AwayScore) == "0");
    CHECK(field(e, FieldId::HomeFouls) == "0");
    CHECK(field(e, FieldId::HomeShots) == "");
    CHECK(field(e, FieldId::Strength) == "");
    CHECK(field(e, FieldId::PlayTime) == "00:00");
}

TEST_CASE("the clock runs only between start and stop and ends the period at zero") {
    MatchEngine e = engineFor("futsal");
    CHECK(run(e, cmd::ClockStart{}).isOk());
    e.advance(sec(1));
    CHECK(field(e, FieldId::Clock) == "19:59");
    CHECK(run(e, cmd::ClockToggle{}, sec(2)).isOk());
    e.advance(sec(10));
    CHECK(field(e, FieldId::Clock) == "19:58");
    run(e, cmd::ClockStart{}, sec(10));
    e.advance(sec(10) + sec(1198));
    CHECK(field(e, FieldId::Clock) == "00:00");
    CHECK_FALSE(e.clock().running());
    REQUIRE_FALSE(e.events().events().empty());
    CHECK(e.events().events().front().type == EventType::PeriodStart);
    CHECK(e.events().events().back().type == EventType::PeriodEnd);
    const CommandResult r = run(e, cmd::ClockStart{}, sec(2000));
    CHECK(r.status == CommandResult::Status::Rejected);
    CHECK(r.reason == "clock.atLimit");
}

TEST_CASE("reset is refused while running") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::ClockStart{});
    CHECK(run(e, cmd::ClockReset{}, sec(1)).reason == "clock.running");
    run(e, cmd::ClockStop{}, sec(5));
    CHECK(run(e, cmd::ClockReset{}, sec(5)).isOk());
    CHECK(field(e, FieldId::Clock) == "20:00");
}

TEST_CASE("changing period: refused while running, confirmation mid-period, free at start or end") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::ClockStart{});
    CHECK(run(e, cmd::PeriodNext{}, sec(10)).reason == "period.clockRunning");
    run(e, cmd::ClockStop{}, sec(10));
    const CommandResult r = run(e, cmd::PeriodNext{}, sec(10));
    CHECK(r.status == CommandResult::Status::NeedsConfirmation);
    CHECK(r.reason == "period.midPeriod");
    CHECK(run(e, cmd::PeriodNext{true}, sec(10)).isOk());
    CHECK(field(e, FieldId::Period) == "2");
    CHECK(field(e, FieldId::Clock) == "20:00");
    CHECK(run(e, cmd::PeriodPrev{}, sec(10)).isOk()); // period 2 is at its start
    CHECK(field(e, FieldId::Clock) == "19:50");       // period 1 comes back where it was left
    CHECK(run(e, cmd::PeriodPrev{}, sec(10)).reason == "period.noPrev");
}

TEST_CASE("futsal fouls per half, overtime continues the 2nd, going back restores the 1st") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::AddStat{Team::Home, Stat::Fouls, 3});
    run(e, cmd::PeriodNext{});
    CHECK(field(e, FieldId::HomeFouls) == "0");
    run(e, cmd::AddStat{Team::Home, Stat::Fouls, 1});
    run(e, cmd::PeriodNext{});
    CHECK(field(e, FieldId::Period) == "OT");
    CHECK(field(e, FieldId::HomeFouls) == "1");
    run(e, cmd::PeriodPrev{});
    run(e, cmd::PeriodPrev{});
    CHECK(field(e, FieldId::HomeFouls) == "3");
    run(e, cmd::PeriodNext{});
    run(e, cmd::PeriodNext{});
    run(e, cmd::PeriodNext{});
    CHECK(field(e, FieldId::Period) == "OT2");
    CHECK(run(e, cmd::PeriodNext{}).reason == "period.noNext");
}

TEST_CASE("basketball fouls per quarter, overtime continues the 4th, going back restores") {
    MatchEngine e = engineFor("basketball");
    run(e, cmd::AddStat{Team::Home, Stat::Fouls, 2}); // Q1
    run(e, cmd::PeriodNext{});
    CHECK(field(e, FieldId::HomeFouls) == "0"); // Q2
    run(e, cmd::AddStat{Team::Home, Stat::Fouls, 3});
    run(e, cmd::PeriodNext{});
    CHECK(field(e, FieldId::HomeFouls) == "0"); // Q3
    run(e, cmd::PeriodNext{});
    run(e, cmd::AddStat{Team::Home, Stat::Fouls, 4}); // Q4
    run(e, cmd::PeriodNext{});
    CHECK(field(e, FieldId::Period) == "OT");
    CHECK(field(e, FieldId::HomeFouls) == "4"); // overtime continues the 4th quarter's bucket
    run(e, cmd::AddStat{Team::Home, Stat::Fouls, 1});
    CHECK(field(e, FieldId::HomeFouls) == "5");
    run(e, cmd::PeriodPrev{});
    CHECK(field(e, FieldId::HomeFouls) == "5"); // back to Q4: same bucket as OT
    run(e, cmd::PeriodPrev{});
    CHECK(field(e, FieldId::HomeFouls) == "0"); // back to Q3
    run(e, cmd::PeriodPrev{});
    CHECK(field(e, FieldId::HomeFouls) == "3"); // back to Q2
    run(e, cmd::PeriodPrev{});
    CHECK(field(e, FieldId::HomeFouls) == "2"); // back to Q1
}

TEST_CASE("soccer: continuous time and the two stoppage modes") {
    MatchEngine secondary = engineFor("soccer");
    run(secondary, cmd::ClockSet{minutes(44) + seconds(50)});
    run(secondary, cmd::ClockStart{});
    secondary.advance(sec(40));
    CHECK(field(secondary, FieldId::Clock) == "45:00");
    CHECK(field(secondary, FieldId::Stoppage) == "+0:30");
    run(secondary, cmd::StoppageSet{3});
    CHECK(field(secondary, FieldId::StoppageAnnounced) == "+3");
    run(secondary, cmd::ClockStop{}, sec(40));
    CHECK(run(secondary, cmd::PeriodNext{}, sec(40)).isOk()); // past the duration: no confirmation
    CHECK(field(secondary, FieldId::Clock) == "45:00");
    CHECK(field(secondary, FieldId::Stoppage) == "");

    MatchSettings s = MatchSettings::forSport(*findSport("soccer"));
    s.stoppage = StoppageMode::RunPastDuration;
    MatchEngine past(s);
    run(past, cmd::ClockSet{minutes(44) + seconds(50)});
    run(past, cmd::ClockStart{});
    past.advance(sec(40));
    CHECK(field(past, FieldId::Clock) == "45:30");
    CHECK(field(past, FieldId::Stoppage) == "");
}

TEST_CASE("soccer red cards reduce the side; shots are disabled") {
    MatchEngine e = engineFor("soccer");
    run(e, cmd::AddStat{Team::Home, Stat::Fouls2, 1});
    CHECK(field(e, FieldId::Strength) == "10-11");
    CHECK(field(e, FieldId::HomeFouls2) == "1");
    CHECK(run(e, cmd::AddStat{Team::Home, Stat::Shots, 1}).reason == "stat.disabled");
}

TEST_CASE("hockey penalties drive strength and follow the clock and its arrows") {
    MatchEngine e = engineFor("ice_hockey");
    CHECK(run(e, cmd::PenaltyAdd{Team::Home, "12", {{minutes(2), true}}}).isOk());
    CHECK(field(e, FieldId::Strength) == "4-5");
    CHECK(field(e, FieldId::HomePenalty1Player) == "12");
    CHECK(field(e, FieldId::HomePenalty1Time) == "2:00");
    CHECK(field(e, FieldId::HomePenalty1Label) == "12 2:00");
    CHECK(field(e, FieldId::HomePenalty2Player) == "");
    run(e, cmd::ClockStart{});
    e.advance(sec(30));
    CHECK(field(e, FieldId::HomePenalty1Time) == "1:30");
    run(e, cmd::ClockAdjust{seconds(10)}, sec(30)); // the countdown goes back 10 s
    CHECK(field(e, FieldId::HomePenalty1Time) == "1:40");
    e.advance(sec(130));
    CHECK(field(e, FieldId::HomePenalty1Player) == "");
    CHECK(field(e, FieldId::Strength) == "");
}

TEST_CASE("a command with a stale timestamp never moves the clock or the penalties backwards") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Home, "12", {{minutes(2), true}}});
    run(e, cmd::ClockStart{});
    e.advance(sec(90));
    CHECK(field(e, FieldId::Clock) == "18:30");
    CHECK(field(e, FieldId::HomePenalty1Time) == "0:30");
    run(e, cmd::ClockAdjust{0}, 0); // queued command carrying an older timestamp
    CHECK(field(e, FieldId::Clock) == "18:30");
    CHECK(field(e, FieldId::HomePenalty1Time) == "0:30");
    CHECK(field(e, FieldId::HomePenalty1Player) == "12");
    e.advance(sec(100));
    CHECK(field(e, FieldId::Clock) == "18:20");
    CHECK(field(e, FieldId::HomePenalty1Time) == "0:20");
}

TEST_CASE("penalties do not run while the clock is stopped") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Away, "3", {{minutes(2), true}}});
    e.advance(sec(60));
    CHECK(field(e, FieldId::AwayPenalty1Time) == "2:00");
}

TEST_CASE("compound penalty label shows the second phase; edit, cancel and cancel-by-slot") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Home, "7", {{minutes(2), true}, {minutes(2), true}}});
    run(e, cmd::PenaltyAdd{Team::Home, "9", {{minutes(5), true}}});
    CHECK(field(e, FieldId::HomePenalty1Label) == "7 2:00");
    const PenaltyId first = e.penalties(Team::Home).all()[0].id;
    const PenaltyId second = e.penalties(Team::Home).all()[1].id;
    CHECK(run(e, cmd::PenaltyEdit{first, seconds(45)}).isOk());
    CHECK(field(e, FieldId::HomePenalty1Time) == "0:45");
    CHECK(run(e, cmd::PenaltyCancel{first}).isOk());
    CHECK(field(e, FieldId::HomePenalty1Time) == "2:00"); // second phase
    CHECK(run(e, cmd::PenaltyCancelActive{Team::Home, 1}).isOk());
    CHECK(e.penalties(Team::Home).find(second) == nullptr);
    CHECK(run(e, cmd::PenaltyCancelActive{Team::Home, 5}).reason == "penalty.notFound");
    CHECK(run(e, cmd::PenaltyEdit{999, 10}).reason == "penalty.notFound");
    CHECK(run(e, cmd::PenaltyCancel{999}).reason == "penalty.notFound");
}

TEST_CASE("penalty label template with the second phase placeholder") {
    MatchSettings s = MatchSettings::forSport(*findSport("ice_hockey"));
    s.penaltyLabelFormat = "#{player} {time}{phase2}";
    MatchEngine e(s);
    run(e, cmd::PenaltyAdd{Team::Away, "22", {{minutes(2), true}, {minutes(10), false}}});
    CHECK(field(e, FieldId::AwayPenalty1Label) == "#22 2:00+10:00");
}

TEST_CASE("penalty commands are refused where they do not apply") {
    MatchEngine futsal = engineFor("futsal");
    CHECK(run(futsal, cmd::PenaltyAdd{Team::Home, "1", {{minutes(2), true}}}).reason ==
          "penalty.disabled");
    MatchEngine hockey = engineFor("ice_hockey");
    CHECK(run(hockey, cmd::PenaltyAdd{Team::Home, "1", {}}).reason == "penalty.invalid");
    for (int i = 0; i < 8; ++i)
        run(hockey, cmd::PenaltyAdd{Team::Home, std::to_string(i), {{minutes(2), true}}});
    CHECK(run(hockey, cmd::PenaltyAdd{Team::Home, "x", {{minutes(2), true}}}).reason ==
          "penalty.full");
}

TEST_CASE("score values, names, score events and end of match") {
    MatchEngine e = engineFor("rugby_union");
    run(e, cmd::SetTeamName{Team::Home, "Lions"});
    CHECK(run(e, cmd::AddStat{Team::Home, Stat::Score, 5}).isOk());
    run(e, cmd::AddStat{Team::Home, Stat::Score, -10});
    CHECK(field(e, FieldId::HomeScore) == "0");
    CHECK(field(e, FieldId::HomeName) == "Lions");
    const auto& events = e.events().events();
    REQUIRE(events.size() == 1);
    CHECK(events[0].type == EventType::Score);
    CHECK(events[0].team == Team::Home);
    CHECK(events[0].homeScore == 5);
    run(e, cmd::ClockStart{});
    CHECK(run(e, cmd::EndMatch{}, sec(3)).isOk());
    CHECK_FALSE(e.clock().running());
    CHECK(e.events().events().back().type == EventType::MatchEnd);
}

TEST_CASE("play time adds up completed periods") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::ClockStart{});
    e.advance(sec(1200));
    CHECK(run(e, cmd::PeriodNext{}, sec(1200)).isOk());
    run(e, cmd::ClockStart{}, sec(1300));
    e.advance(sec(1600));
    CHECK(field(e, FieldId::PlayTime) == "25:00");
    CHECK(e.playTime() == minutes(25));
}

TEST_CASE("leaving a period mid-way logs its end once") {
    MatchEngine e = engineFor("soccer");
    run(e, cmd::ClockStart{});
    run(e, cmd::ClockStop{}, sec(60));
    run(e, cmd::PeriodNext{true}, sec(60));
    const auto& events = e.events().events();
    REQUIRE(events.size() == 2);
    CHECK(events[0].type == EventType::PeriodStart);
    CHECK(events[1].type == EventType::PeriodEnd);
    CHECK(events[1].period == 1);
}

TEST_CASE("snapshot and fromSnapshot give back the same match, clock stopped") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::AddStat{Team::Away, Stat::Score, 2});
    run(e, cmd::AddStat{Team::Home, Stat::Shots, 7});
    run(e, cmd::PenaltyAdd{Team::Home, "12", {{minutes(2), true}}});
    run(e, cmd::ClockStart{});
    e.advance(sec(90));
    // At the real time this command is actually issued: apply() advances the clock to `now`
    // before every command, so a stale now = 0 here would otherwise undo the 90 s already played.
    run(e, cmd::StoppageSet{2}, sec(90));
    const MatchSnapshot snap = e.snapshot();
    MatchEngine back = MatchEngine::fromSnapshot(snap);
    CHECK(back.fields() == e.fields());
    CHECK_FALSE(back.clock().running());
    CHECK(back.events().events().size() == e.events().events().size());
    run(back, cmd::PenaltyAdd{Team::Home, "4", {{minutes(2), true}}});
    CHECK(back.penalties(Team::Home).all().back().id == snap.nextPenaltyId);
}

// --- Fix round 1 -------------------------------------------------------------------------

TEST_CASE("a goal at the buzzer does not duplicate the period's PeriodEnd") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::ClockStart{});
    e.advance(sec(1200)); // hits 0:00: PeriodEnd logged automatically
    run(e, cmd::AddStat{Team::Home, Stat::Score, 1}, sec(1200)); // goal right at the buzzer
    CHECK(run(e, cmd::PeriodNext{}, sec(1200)).isOk());
    const auto& events = e.events().events();
    const auto ends = std::count_if(events.begin(), events.end(), [](const MatchEvent& ev) {
        return ev.type == EventType::PeriodEnd && ev.period == 1;
    });
    CHECK(ends == 1);
}

TEST_CASE("resetting and rerunning an ended period logs the end only once") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::ClockStart{});
    e.advance(sec(1200)); // reaches 0:00: PeriodEnd logged
    CHECK_FALSE(e.clock().running());
    run(e, cmd::ClockReset{}, sec(1200));
    CHECK(field(e, FieldId::Clock) == "20:00");
    run(e, cmd::ClockStart{}, sec(1300));
    e.advance(sec(1300) + sec(1200)); // runs down to 0:00 again
    const auto& events = e.events().events();
    const auto ends = std::count_if(events.begin(), events.end(), [](const MatchEvent& ev) {
        return ev.type == EventType::PeriodEnd && ev.period == 1;
    });
    CHECK(ends == 1);
}

TEST_CASE("the announced stoppage time is cleared when the period changes") {
    MatchEngine e = engineFor("soccer");
    run(e, cmd::ClockSet{minutes(45)});
    run(e, cmd::StoppageSet{3});
    CHECK(field(e, FieldId::StoppageAnnounced) == "+3");
    CHECK(run(e, cmd::PeriodNext{}, sec(0)).isOk()); // at the duration limit: no confirmation
    CHECK(field(e, FieldId::StoppageAnnounced) == "");
}

TEST_CASE("the relative announced stoppage adds and never goes below zero") {
    MatchEngine e = engineFor("soccer");
    run(e, cmd::StoppageSet{2});
    CHECK(e.stoppageAnnounced() == 2);
    run(e, cmd::StoppageAdd{3});
    CHECK(e.stoppageAnnounced() == 5);
    CHECK(field(e, FieldId::StoppageAnnounced) == "+5");
    run(e, cmd::StoppageAdd{-10});
    CHECK(e.stoppageAnnounced() == 0);
    CHECK(field(e, FieldId::StoppageAnnounced) == "");
}

TEST_CASE("an arrow that drives a running countdown to zero ends the period") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::ClockStart{});
    e.advance(sec(1));                              // 19:59
    run(e, cmd::ClockAdjust{-minutes(20)}, sec(1)); // pulls it straight down to 0:00 while running
    CHECK(field(e, FieldId::Clock) == "00:00");
    CHECK_FALSE(e.clock().running());
    const auto& events = e.events().events();
    REQUIRE_FALSE(events.empty());
    CHECK(events.back().type == EventType::PeriodEnd);
}

TEST_CASE("ClockReset restarts the period clock without touching penalties") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Home, "9", {{minutes(2), true}}});
    run(e, cmd::ClockStart{});
    e.advance(sec(30));
    CHECK(field(e, FieldId::HomePenalty1Time) == "1:30");
    run(e, cmd::ClockStop{}, sec(30));
    run(e, cmd::ClockReset{}, sec(30));
    CHECK(field(e, FieldId::Clock) == "20:00");           // period clock back to its start
    CHECK(field(e, FieldId::HomePenalty1Time) == "1:30"); // penalty untouched by the reset
}

TEST_CASE("ClockSet moves penalties like the arrows do") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Home, "9", {{minutes(2), true}}});
    CHECK(field(e, FieldId::HomePenalty1Time) == "2:00");
    run(e, cmd::ClockSet{minutes(19)}); // countdown pulled down by 1 minute while stopped
    CHECK(field(e, FieldId::Clock) == "19:00");
    CHECK(field(e, FieldId::HomePenalty1Time) == "1:00"); // the penalty followed the clock
}

TEST_CASE("ClockSet works on a countdown and clamps to its bounds") {
    MatchEngine e = engineFor("futsal");              // 20:00 countdown
    CHECK(run(e, cmd::ClockSet{minutes(25)}).isOk()); // above the period duration: clamped
    CHECK(field(e, FieldId::Clock) == "20:00");
    CHECK(run(e, cmd::ClockSet{minutes(5)}).isOk());
    CHECK(field(e, FieldId::Clock) == "05:00");
    CHECK(run(e, cmd::ClockSet{0}).isOk());
    CHECK(field(e, FieldId::Clock) == "00:00");
}

TEST_CASE("EndMatch is idempotent") {
    MatchEngine e = engineFor("rugby_union");
    run(e, cmd::ClockStart{});
    CHECK(run(e, cmd::EndMatch{}, sec(3)).isOk());
    const CommandResult r = run(e, cmd::EndMatch{}, sec(5));
    CHECK(r.status == CommandResult::Status::Rejected);
    CHECK(r.reason == "match.ended");
    const auto& events = e.events().events();
    const auto ends = std::count_if(events.begin(), events.end(), [](const MatchEvent& ev) {
        return ev.type == EventType::MatchEnd;
    });
    CHECK(ends == 1);
}

TEST_CASE("AddStat saturates extreme deltas instead of overflowing") {
    MatchEngine e = engineFor("rugby_union");
    CHECK(run(e, cmd::AddStat{Team::Home, Stat::Score, std::numeric_limits<int>::max()}).isOk());
    CHECK(field(e, FieldId::HomeScore) == std::to_string(std::numeric_limits<int>::max()));
    CHECK(run(e, cmd::AddStat{Team::Home, Stat::Score, std::numeric_limits<int>::max()}).isOk());
    CHECK(field(e, FieldId::HomeScore) == std::to_string(std::numeric_limits<int>::max()));
    CHECK(run(e, cmd::AddStat{Team::Home, Stat::Score, std::numeric_limits<int>::min()}).isOk());
    CHECK(field(e, FieldId::HomeScore) == "0");
}

TEST_CASE("penalty fields cover both slots and the away side") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Home, "5", {{minutes(2), true}}});
    run(e, cmd::PenaltyAdd{Team::Home, "8", {{minutes(5), true}}});
    run(e, cmd::PenaltyAdd{Team::Away, "17", {{minutes(2), true}}});
    CHECK(field(e, FieldId::HomePenalty1Player) == "5");
    CHECK(field(e, FieldId::HomePenalty1Time) == "2:00");
    CHECK(field(e, FieldId::HomePenalty2Player) == "8");
    CHECK(field(e, FieldId::HomePenalty2Time) == "5:00");
    CHECK(field(e, FieldId::HomePenalty2Label) == "8 5:00");
    CHECK(field(e, FieldId::AwayPenalty1Player) == "17");
    CHECK(field(e, FieldId::AwayPenalty1Time) == "2:00");
    CHECK(field(e, FieldId::AwayPenalty1Label) == "17 2:00");
    CHECK(field(e, FieldId::AwayPenalty2Player) == "");
}

TEST_CASE("a misconduct runs alongside two running minors without taking a slot") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Home, "5", {{minutes(2), true}}});
    run(e, cmd::PenaltyAdd{Team::Home, "8", {{minutes(2), true}}});
    run(e, cmd::PenaltyAdd{Team::Home, "12", {{minutes(10), false}}}); // misconduct: doesn't reduce
    CHECK(field(e, FieldId::Strength) == "3-5"); // the two minors reduce; the misconduct does not
    CHECK(field(e, FieldId::HomePenalty1Player) == "5");
    CHECK(field(e, FieldId::HomePenalty2Player) == "8");
}

TEST_CASE("PenaltyCancelActive can target a non-reducing penalty holding the second slot") {
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Home, "5", {{minutes(2), true}}});
    run(e, cmd::PenaltyAdd{Team::Home, "12", {{minutes(10), false}}});
    CHECK(field(e, FieldId::HomePenalty2Player) == "12");
    const PenaltyId misconduct = e.penalties(Team::Home).all()[1].id;
    CHECK(run(e, cmd::PenaltyCancelActive{Team::Home, 1}).isOk());
    CHECK(e.penalties(Team::Home).find(misconduct) == nullptr);
    CHECK(field(e, FieldId::HomePenalty2Player) == "");
}

TEST_CASE("soccer can be configured to stop at duration instead of the secondary counter") {
    MatchSettings s = MatchSettings::forSport(*findSport("soccer"));
    s.stoppage = StoppageMode::StopAtDuration;
    MatchEngine e(s);
    run(e, cmd::ClockSet{minutes(44) + seconds(50)});
    run(e, cmd::ClockStart{});
    e.advance(sec(40));
    CHECK(field(e, FieldId::Clock) == "45:00");
    CHECK_FALSE(e.clock().running());
    CHECK(field(e, FieldId::Stoppage) == "");
}

TEST_CASE("engine-level snapshot round trip preserves foul buckets, started periods and period "
          "end values") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::AddStat{Team::Home, Stat::Fouls, 3});
    run(e, cmd::ClockStart{});
    e.advance(sec(500));
    run(e, cmd::ClockStop{}, sec(500));
    CHECK(run(e, cmd::PeriodNext{true}, sec(500)).isOk());
    run(e, cmd::AddStat{Team::Home, Stat::Fouls, 1});

    const MatchSnapshot snap = e.snapshot();
    MatchEngine back = MatchEngine::fromSnapshot(snap);

    CHECK(back.counters().foulBuckets() == e.counters().foulBuckets());
    CHECK(field(back, FieldId::HomeFouls) == "1"); // current (2nd) half's bucket

    const auto countStarts = [](const MatchEngine& eng) {
        const auto& ev = eng.events().events();
        return std::count_if(ev.begin(), ev.end(),
                             [](const MatchEvent& e) { return e.type == EventType::PeriodStart; });
    };
    const auto startsBefore = countStarts(back);
    CHECK(run(back, cmd::PeriodPrev{}).isOk());
    CHECK(field(back, FieldId::HomeFouls) == "3"); // 1st half's bucket, via periodEndValues_
    CHECK(field(back, FieldId::Clock) == "11:40"); // 1st half resumes where it was left
    CHECK(run(back, cmd::ClockStart{}).isOk());
    // period 1 was already started before the snapshot: restarting it logs no new PeriodStart.
    CHECK(countStarts(back) == startsBefore);
}

// --- Fix round 2 -------------------------------------------------------------------------

TEST_CASE("apply() advances the clock first, so a command between ticks sees the current time") {
    // Before apply() called advance(now) itself, a handler that does not advance (PenaltyEdit,
    // AddStat...) acted on state left over from the caller's last explicit advance() call: the
    // time between that call and `now` was skipped at the moment of the command, then dumped in
    // full onto whatever ran next, including a penalty edited (or a stat added) in between.
    MatchEngine e = engineFor("ice_hockey");
    run(e, cmd::PenaltyAdd{Team::Home, "9", {{minutes(2), true}}});
    const PenaltyId id = e.penalties(Team::Home).all().front().id;
    run(e, cmd::ClockStart{});
    e.advance(sec(30)); // last explicit sync: 2:00 - 0:30 = 1:30 remaining
    REQUIRE(field(e, FieldId::HomePenalty1Time) == "1:30");

    // 5 more seconds pass before this edit is applied, with no explicit advance() in between.
    CHECK(run(e, cmd::PenaltyEdit{id, seconds(60)}, sec(35)).isOk());
    CHECK(field(e, FieldId::HomePenalty1Time) == "1:00"); // set to exactly 60s at t = 35

    // One more second: a stale internal clock would instead replay the 5 s gap it never
    // synced, taking the penalty down to 0:54 instead of 0:59.
    e.advance(sec(36));
    CHECK(field(e, FieldId::HomePenalty1Time) == "0:59");
}

TEST_CASE("apply() advances the clock first, so an event's playTime is not stale") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::ClockStart{});
    e.advance(sec(10)); // last explicit sync at t = 10
    CHECK(run(e, cmd::AddStat{Team::Home, Stat::Score, 1}, sec(15)).isOk()); // scored at t = 15
    const auto& events = e.events().events();
    REQUIRE(events.size() == 2); // period start, score
    CHECK(events[1].type == EventType::Score);
    CHECK(events[1].playTime == seconds(15)); // not seconds(10), the stale last-synced value
}

TEST_CASE("ClockAdjust saturates instead of overflowing on an extreme delta") {
    MatchEngine e = engineFor("futsal"); // 20:00 countdown
    CHECK(run(e, cmd::ClockAdjust{std::numeric_limits<Tenths>::max()}).isOk());
    CHECK(field(e, FieldId::Clock) == "20:00"); // clamped to the period duration, no UB overflow
    CHECK(run(e, cmd::ClockAdjust{std::numeric_limits<Tenths>::min()}).isOk());
    CHECK(field(e, FieldId::Clock) == "00:00"); // clamped to zero
}

TEST_CASE("ClockSet saturates instead of overflowing on an extreme target") {
    MatchEngine e = engineFor("futsal");
    CHECK(run(e, cmd::ClockSet{std::numeric_limits<Tenths>::max()}).isOk());
    CHECK(field(e, FieldId::Clock) == "20:00");
    CHECK(run(e, cmd::ClockSet{std::numeric_limits<Tenths>::min()}).isOk());
    CHECK(field(e, FieldId::Clock) == "00:00");
}

TEST_CASE("nextClockChangeAt: whole seconds, or tenths in the last minute when enabled") {
    MatchEngine e = engineFor("futsal");
    CHECK_FALSE(e.nextClockChangeAt(0).has_value()); // stopped
    run(e, cmd::ClockSet{seconds(25)});
    run(e, cmd::ClockStart{});
    CHECK(e.nextClockChangeAt(0) == 1'000'000);

    MatchSettings s = MatchSettings::forSport(*findSport("futsal"));
    s.tenthsInLastMinute = true;
    MatchEngine t(s);
    run(t, cmd::ClockSet{seconds(30)});
    run(t, cmd::ClockStart{});
    CHECK(t.nextClockChangeAt(0) == 100'000);

    run(t, cmd::ClockStop{}, 0);
    run(t, cmd::ClockSet{seconds(90)});
    run(t, cmd::ClockStart{});
    CHECK(t.nextClockChangeAt(0) == 1'000'000); // above one minute: whole seconds

    MatchSettings up = MatchSettings::forSport(*findSport("soccer"));
    up.tenthsInLastMinute = true;
    MatchEngine u(up);
    run(u, cmd::ClockStart{});
    CHECK(u.nextClockChangeAt(0) == 1'000'000); // a count-up never shows tenths
}

TEST_CASE("nextClockChangeAt: a countdown at exactly one minute already counts tenths") {
    MatchSettings s = MatchSettings::forSport(*findSport("futsal"));
    s.tenthsInLastMinute = true;
    MatchEngine e(s);
    run(e, cmd::ClockSet{seconds(60)});
    run(e, cmd::ClockStart{});
    CHECK(e.nextClockChangeAt(0) == 100'000);
}

TEST_CASE("a match snapshotted while the clock runs restores with the clock stopped at the saved "
          "value") {
    MatchEngine e = engineFor("futsal");
    run(e, cmd::AddStat{Team::Home, Stat::Score, 3});
    run(e, cmd::ClockStart{});
    e.advance(sec(75)); // running: the clock value is whatever the last advance left
    const MatchSnapshot snap = e.snapshot();
    MatchEngine back = MatchEngine::fromSnapshot(snap);
    CHECK_FALSE(back.clock().running());
    CHECK(back.clock().value() == e.clock().value());
    CHECK(back.fields() == e.fields());
    // Time passing after the restore does not move a stopped clock.
    back.advance(sec(500));
    CHECK(back.clock().value() == e.clock().value());
}
