import {parseRecurrence} from "../../src/Parser/parseValues";
import iterateReccurences from "../../src/Getters/iterateReccurences";
import {DateTimeClass, UTCDateTime} from "../../src/Parser/ValueTypes/DateTime";
import {Recur, RecurFrequency} from "../../src/Parser/ValueTypes/Recur";

describe('iterateReccurences Tests', () => {
    // Samples are taken from https://icalendar.org/iCalendar-RFC-5545/3-8-5-3-recurrence-rule.html
    const rruleSamples: [string,string][] = [
        ['Daily basic', 'FREQ=DAILY;COUNT=5'], // Every day for 5 occurrences
        ['Daily with interval', 'FREQ=DAILY;INTERVAL=2;COUNT=5'], // Every other day for 5 occurrences
        ['Weekly weekdays', 'FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=6'], // Monday, Wednesday, Friday for 6 occurrences
        ['Weekly weekends', 'FREQ=WEEKLY;BYDAY=SA,SU;COUNT=4'], // Saturday and Sunday for 4 occurrences
        ['Every Tuesday in February', 'FREQ=WEEKLY;BYDAY=TU;BYMONTH=2;COUNT=12'],
        ['First Mondays of the next 4 years', 'FREQ=YEARLY;BYDAY=1MO;COUNT=4'],
        ['Every second weekend with weekstart on Monday', 'FREQ=WEEKLY;BYDAY=SA,SU;COUNT=4;INTERVAL=2'],
        ['Every second weekend with weekstart on Sunday', 'FREQ=WEEKLY;BYDAY=SA,SU;COUNT=4;INTERVAL=2;WKST=SU'],
        ['Next 5 Last Sunday of March', 'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU;COUNT=5'],
        ['Today but only in January, June and August', 'FREQ=YEARLY;BYMONTH=1,6,8;COUNT=12'],
        ['Monthly specific date', 'FREQ=MONTHLY;BYMONTHDAY=15;COUNT=6'], // 15th of each month for 6 occurrences
        ['Monthly first Monday', 'FREQ=MONTHLY;BYDAY=1MO;COUNT=6'],
        ['Monthly last Monday', 'FREQ=MONTHLY;BYDAY=-1MO;COUNT=6'],
        ['Monthly last day', 'FREQ=MONTHLY;BYMONTHDAY=-1;COUNT=6'], // Last day of each month for 6 occurrences
        ['Yearly Christmas', 'FREQ=YEARLY;MONTH=12;BYMONTHDAY=25;COUNT=3'], // December 25th for 3 years
        ['Yearly Thanksgiving', 'FREQ=YEARLY;BYMONTH=11;BYDAY=4TH;COUNT=3'], // 4th Thursday of November for 3 years
        ['Bi-weekly Friday', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=FR;COUNT=6'], // Every other Friday for 6 occurrences
        ['Quarterly first day', 'FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=1;COUNT=4'], // First day of every quarter for 4 occurrences
        ['Time-bounded weekly', 'FREQ=WEEKLY;BYDAY=TU;UNTIL=20260401T000000Z'], // Every Tuesday until April 1, 2026
        ['Complex multiple BY rules', 'FREQ=YEARLY;BYMONTH=6,12;BYMONTHDAY=1,15;COUNT=8'], // 1st and 15th of June and December
        ['First workday of month using SETPOS', 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=1;COUNT=6'],
        ['Last workday of month using SETPOS', 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=6'],
        ['Leap year February 29', 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29;COUNT=3'], // February 29th (leap years only)
        ['Weekly with WKST', 'FREQ=WEEKLY;BYDAY=MO;WKST=SU;COUNT=4'], // Every Monday with week starting on Sunday
        ['Fixed BYHOUR/BYMINUTE/BYSECOND offsets', 'FREQ=MONTHLY;BYHOUR=14;BYMINUTE=30;BYSECOND=00;COUNT=24']
    ] as const;

    it.each(rruleSamples)('Should correctly generate RRule recurrences for %s', (name, sample) => {
        const {toString, ...rrule} = parseRecurrence(sample);

        expect([...iterateReccurences(rrule, {DTSTART: new DateTimeClass(new Date('2026-02-23'), true, true, undefined) as UTCDateTime, VTIMEZONE: null})]).toMatchSnapshot();
    });

    describe('BYDAY time of day', () => {
        const DTSTART = new DateTimeClass(new Date('2026-03-29T02:15:30Z'), true, true, undefined) as UTCDateTime;

        it.each([
            ['FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU;COUNT=3', [
                '2026-03-29T02:15:30.000Z', '2027-03-28T02:15:30.000Z', '2028-03-26T02:15:30.000Z'
            ]],
            ['FREQ=MONTHLY;BYDAY=-1SU;COUNT=2', [
                '2026-03-29T02:15:30.000Z', '2026-04-26T02:15:30.000Z'
            ]],
            ['FREQ=MONTHLY;BYDAY=SU;BYMINUTE=45;COUNT=2', [
                '2026-03-29T02:45:30.000Z', '2026-04-05T02:45:30.000Z'
            ]],
            ['FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU;BYHOUR=8;BYMINUTE=0;BYSECOND=5;COUNT=1', [
                '2026-03-29T08:00:05.000Z'
            ]]
        ] as [string, string[]][])('inherits only unspecified fields for %s', (rule, expected) => {
            const dates = [...iterateReccurences(parseRecurrence(rule), {DTSTART, VTIMEZONE: null})];

            expect(dates.map(date => date.toISOString())).toEqual(expected);
        });
    });

    describe('Frequency iteration', () => {

        const frequencies: [RecurFrequency, number][] = [
            [RecurFrequency.Secondly, 61],
            [RecurFrequency.Minutely, 61],
            [RecurFrequency.Hourly, 25],
            [RecurFrequency.Daily, 30],
            [RecurFrequency.Weekly, 5],
            [RecurFrequency.Monthly, 13],
            [RecurFrequency.Yearly, 5],
        ];

        // We're picking a leap year to make sure that "daily" generates February 29 and also moves to March 1
        const start = new DateTimeClass(new Date('2028-02-01'), true, true, undefined) as UTCDateTime;

        it.each(frequencies)('iterates for %s frequency', (frequency, count) => {
            const recurrences = [...iterateReccurences(parseRecurrence(`FREQ=${frequency};COUNT=${count}`), {
                DTSTART: start,
                VTIMEZONE: null
            })];

            expect(recurrences).toMatchSnapshot();
        });

        it('correctly iterates over the end of month', () => {
            const recurrences = [...iterateReccurences(parseRecurrence(`FREQ=MONTHLY;COUNT=14`), {
                DTSTART: new DateTimeClass(new Date('2027-01-31'), true, true, undefined) as UTCDateTime,
                VTIMEZONE: null
            })];

            expect(recurrences).toMatchSnapshot();
        });

        it('correctly iterates yearly over February 29', () => {
            const recurrences = [...iterateReccurences(parseRecurrence(`FREQ=YEARLY;COUNT=5`), {
                DTSTART: new DateTimeClass(new Date('2028-02-29'), true, true, undefined) as UTCDateTime,
                VTIMEZONE: null
            })];

            expect(recurrences).toMatchSnapshot();
        });

        it('correctly skips leap year in 1900', () => {
            const recurrences = [...iterateReccurences(parseRecurrence(`FREQ=YEARLY;COUNT=5`), {
                DTSTART: new DateTimeClass(new Date('1896-02-29'), true, true, undefined) as UTCDateTime,
                VTIMEZONE: null
            })];

            expect(recurrences).toMatchSnapshot();
        });
    });

    describe('Correct end datetime selection', () => {
        it(`does not include end date`, () => {
            const recurrences = [...iterateReccurences(parseRecurrence(`FREQ=DAILY`), {
                DTSTART: new DateTimeClass(new Date('2026-01-01'), true, true, undefined) as UTCDateTime,
                VTIMEZONE: null,
                end: new Date('2026-01-03'),
            })];

            expect(recurrences).toHaveLength(2);
        });

        it(`selects options.end over until if it's the earlier one`, () => {
            const recurrences = [...iterateReccurences(parseRecurrence(`FREQ=DAILY;UNTIL=20260104T000000Z`), {
                DTSTART: new DateTimeClass(new Date('2026-01-01'), true, true, undefined) as UTCDateTime,
                VTIMEZONE: null,
                end: new Date('2026-01-03'),
            })];

            expect(recurrences).toHaveLength(2);
        });

        it(`selects until over options.end if it's the earlier one`, () => {
            const recurrences = [...iterateReccurences(parseRecurrence(`FREQ=DAILY;UNTIL=20260103T000000Z`), {
                DTSTART: new DateTimeClass(new Date('2026-01-01'), true, true, undefined) as UTCDateTime,
                VTIMEZONE: null,
                end: new Date('2026-01-04'),
            })];

            expect(recurrences).toHaveLength(2);
        });
    })

});