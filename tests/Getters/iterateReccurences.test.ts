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

    type RecurrenceSample = [name: string, start: string, rule: string, expected: string[]];

    function testSamples(samples: RecurrenceSample[]) {
        it.each(samples)('%s', (_name, start, rule, expected) => {
            const occurrences = [...iterateReccurences(
                parseRecurrence(`${rule};COUNT=${expected.length}`),
                {
                    DTSTART: new DateTimeClass(new Date(start), false, true, undefined) as UTCDateTime,
                    VTIMEZONE: null,
                },
            )];

            expect(occurrences).toEqual(expected.map(value => new Date(value)));
        });
    }

    describe('DTSTART inheritance', () => {
        const start = '2026-03-29T02:15:30Z';

        const clockSamples: [name: string, parts: string, times: string[]][] = [
            ['BYHOUR inherits minute and second', ';BYHOUR=2,4', ['02:15:30', '04:15:30']],
            ['BYMINUTE inherits hour and second', ';BYMINUTE=15,45', ['02:15:30', '02:45:30']],
            ['BYSECOND inherits hour and minute', ';BYSECOND=30,50', ['02:15:30', '02:15:50']],
            ['BYHOUR and BYMINUTE inherit second', ';BYHOUR=2,4;BYMINUTE=15,45', ['02:15:30', '02:45:30', '04:15:30', '04:45:30']],
            ['BYHOUR and BYSECOND inherit minute', ';BYHOUR=2,4;BYSECOND=30,50', ['02:15:30', '02:15:50', '04:15:30', '04:15:50']],
            ['BYMINUTE and BYSECOND inherit hour', ';BYMINUTE=15,45;BYSECOND=30,50', ['02:15:30', '02:15:50', '02:45:30', '02:45:50']],
        ];

        testSamples([
            ['monthly BYDAY inherits the full time', start, 'FREQ=MONTHLY;BYDAY=-1SU', [start, '2026-04-26T02:15:30Z', '2026-05-31T02:15:30Z']],
            ['yearly BYDAY inherits the full time', start, 'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', [start, '2027-03-28T02:15:30Z', '2028-03-26T02:15:30Z']],
            ['weekly BYDAY inherits the full time', start, 'FREQ=WEEKLY;BYDAY=SU,WE', [start, '2026-04-01T02:15:30Z', '2026-04-05T02:15:30Z']],
            ...clockSamples.map<RecurrenceSample>(([name, parts, times]) => [
                `monthly BYDAY with ${name}`,
                start,
                `FREQ=MONTHLY;BYDAY=-1SU${parts}`,
                times.map(time => `2026-03-29T${time}Z`),
            ]),
            ['yearly inherits month, day, and time', start, 'FREQ=YEARLY', [start, '2027-03-29T02:15:30Z']],
            ['yearly BYMONTH inherits day and time', start, 'FREQ=YEARLY;BYMONTH=3,5', [start, '2026-05-29T02:15:30Z', '2027-03-29T02:15:30Z']],
            ['monthly inherits day and time', start, 'FREQ=MONTHLY', [start, '2026-04-29T02:15:30Z']],
            ['monthly BYMONTHDAY inherits the full time', start, 'FREQ=MONTHLY;BYMONTHDAY=15,29', [start, '2026-04-15T02:15:30Z', '2026-04-29T02:15:30Z']],
            ['weekly inherits weekday and time', start, 'FREQ=WEEKLY', [start, '2026-04-05T02:15:30Z']],
            ['daily BYHOUR inherits minute and second', start, 'FREQ=DAILY;BYHOUR=2,4', [start, '2026-03-29T04:15:30Z', '2026-03-30T02:15:30Z']],
            ['hourly inherits minute and second', start, 'FREQ=HOURLY', [start, '2026-03-29T03:15:30Z']],
            ['hourly BYMINUTE inherits second', start, 'FREQ=HOURLY;BYMINUTE=15,45', [start, '2026-03-29T02:45:30Z', '2026-03-29T03:15:30Z']],
            ['minutely inherits second', start, 'FREQ=MINUTELY', [start, '2026-03-29T02:16:30Z']],
            ['yearly BYDAY without BYMONTH spans months and inherits the full time', '2026-01-25T02:15:30Z', 'FREQ=YEARLY;BYDAY=SU',
                [
                    '2026-01-25T02:15:30Z',
                    '2026-02-01T02:15:30Z',
                    '2026-02-08T02:15:30Z',
                ],
            ],
        ]);
    });

    describe('Invalid recurrence dates', () => {
        testSamples([
            // ['monthly skips months without the inherited 31st', '2027-01-31T00:00:00Z', 'FREQ=MONTHLY', ['2027-01-31T00:00:00Z', '2027-03-31T00:00:00Z', '2027-05-31T00:00:00Z']],
            // ['monthly BYMONTHDAY skips months without an explicit 31st', '2027-01-31T00:00:00Z', 'FREQ=MONTHLY;BYMONTHDAY=31', ['2027-01-31T00:00:00Z', '2027-03-31T00:00:00Z', '2027-05-31T00:00:00Z']],
            ['yearly BYMONTH skips February 31 rather than rolling into March', '2027-01-31T00:00:00Z', 'FREQ=YEARLY;BYMONTH=1,2,3', ['2027-01-31T00:00:00Z', '2027-03-31T00:00:00Z', '2028-01-31T00:00:00Z']],
            ['yearly skips invalid leap days, including 2100', '2096-02-29T00:00:00Z', 'FREQ=YEARLY', ['2096-02-29T00:00:00Z', '2104-02-29T00:00:00Z', '2108-02-29T00:00:00Z']],
            ['monthly BYMONTHDAY emits the 15th even when the 31st does not exist', '2027-01-31T00:00:00Z', 'FREQ=MONTHLY;BYMONTHDAY=15,31', ['2027-01-31T00:00:00Z', '2027-02-15T00:00:00Z', '2027-03-15T00:00:00Z', '2027-03-31T00:00:00Z',],],
        ]);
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
            const recurrences = [...iterateReccurences(parseRecurrence(`FREQ=MONTHLY;COUNT=14;BYMONTHDAY=-1`), {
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
