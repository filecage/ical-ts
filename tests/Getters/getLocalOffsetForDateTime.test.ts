import {ICS} from "../../src";
import {parseString} from "../../src/parser";
import getLocalOffsetForDateTime from "../../src/Getters/getLocalOffsetForDateTime";
import {getDateFromDateTime} from "../../src/Getters/getDateFromDateTime";
import TimeZoneIdentifier from "../../src/Parser/Properties/TimeZoneIdentifier";
import TimeZoneOffsetFrom from "../../src/Parser/Properties/TimeZoneOffsetFrom";
import TimeZoneOffsetTo from "../../src/Parser/Properties/TimeZoneOffsetTo";
import DateTimeStart from "../../src/Parser/Properties/DateTimeStart";
import RecurrenceRule from "../../src/Parser/Properties/RecurrenceRule";
import RecurrenceDateTimes from "../../src/Parser/Properties/RecurrenceDateTimes";
import {parseDateTime, parseOffset, parseRecurrence} from "../../src/Parser/parseValues";

describe('getLocalOffsetForDateTime() with RDATE and RRULE union', () => {
    it('resolves offset using RDATE only on manually constructed VTIMEZONE', () => {
        const timezones: ICS.VTIMEZONE[] = [{
            TZID: new TimeZoneIdentifier('Custom/RDateOnly', {}),
            STANDARD: [{
                TZOFFSETFROM: new TimeZoneOffsetFrom(parseOffset('+0200'), {}),
                TZOFFSETTO: new TimeZoneOffsetTo(parseOffset('+0100'), {}),
                DTSTART: new DateTimeStart(parseDateTime('20200101T000000', {}), {}),
                RDATE: [
                    new RecurrenceDateTimes([parseDateTime('20231101T020000', {})], {}),
                ],
            }],
            DAYLIGHT: [{
                TZOFFSETFROM: new TimeZoneOffsetFrom(parseOffset('+0100'), {}),
                TZOFFSETTO: new TimeZoneOffsetTo(parseOffset('+0200'), {}),
                DTSTART: new DateTimeStart(parseDateTime('20200401T020000', {}), {}),
            }],
        }];

        // After 2023-11-01 STANDARD RDATE transition -> +0100
        const dt = parseDateTime('20231115T120000', {TZID: 'Custom/RDateOnly'});
        expect(getDateFromDateTime(dt, timezones).valueOf()).toBe(Date.UTC(2023, 10, 15, 11, 0, 0));
    });

    it('resolves offset from parsed VTIMEZONE containing RDATE only', () => {
        const parsed = parseString([
            'BEGIN:VCALENDAR',
            'PRODID:Test',
            'VERSION:2.0',
            'BEGIN:VTIMEZONE',
            'TZID:Custom/ParsedRDate',
            'BEGIN:STANDARD',
            'DTSTART:20200101T000000',
            'TZOFFSETFROM:+0200',
            'TZOFFSETTO:+0100',
            'RDATE:20231101T020000',
            'END:STANDARD',
            'BEGIN:DAYLIGHT',
            'DTSTART:20200401T020000',
            'TZOFFSETFROM:+0100',
            'TZOFFSETTO:+0200',
            'END:DAYLIGHT',
            'END:VTIMEZONE',
            'END:VCALENDAR',
        ].join('\r\n'));

        const timezones = parsed.VCALENDAR[0].VTIMEZONE ?? [];
        const afterStandardRDate = parseDateTime('20231115T120000', {TZID: 'Custom/ParsedRDate'});
        expect(getLocalOffsetForDateTime(afterStandardRDate, timezones).seconds).toBe(-3600);
        expect(getDateFromDateTime(afterStandardRDate, timezones).valueOf()).toBe(Date.UTC(2023, 10, 15, 11, 0, 0));
    });

    it('unions RRULE and RDATE transitions when both are defined', () => {
        const timezones: ICS.VTIMEZONE[] = [{
            TZID: new TimeZoneIdentifier('Custom/Union', {}),
            STANDARD: [{
                TZOFFSETFROM: new TimeZoneOffsetFrom(parseOffset('+0200'), {}),
                TZOFFSETTO: new TimeZoneOffsetTo(parseOffset('+0100'), {}),
                DTSTART: new DateTimeStart(parseDateTime('20201025T030000', {}), {}),
                RRULE: new RecurrenceRule(parseRecurrence('FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU'), {}),
                // Extra standard transition on 2023-06-01 overrides the earlier March RRULE daylight transition
                RDATE: [
                    new RecurrenceDateTimes([parseDateTime('20230601T020000', {})], {}),
                ],
            }],
            DAYLIGHT: [{
                TZOFFSETFROM: new TimeZoneOffsetFrom(parseOffset('+0100'), {}),
                TZOFFSETTO: new TimeZoneOffsetTo(parseOffset('+0200'), {}),
                DTSTART: new DateTimeStart(parseDateTime('20200329T020000', {}), {}),
                RRULE: new RecurrenceRule(parseRecurrence('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU'), {}),
            }],
        }];

        // On 2023-06-15, STANDARD RDATE (2023-06-01) is later than DAYLIGHT RRULE (2023-03-26) -> +0100
        const afterRDate = parseDateTime('20230615T120000', {TZID: 'Custom/Union'});
        expect(getDateFromDateTime(afterRDate, timezones).valueOf()).toBe(Date.UTC(2023, 5, 15, 11, 0, 0));

        // On 2024-06-15, DAYLIGHT RRULE (2024-03-31) is later than STANDARD RRULE (2023-10-29) and RDATE (2023-06-01) -> +0200
        const afterNextRRule = parseDateTime('20240615T120000', {TZID: 'Custom/Union'});
        expect(getDateFromDateTime(afterNextRRule, timezones).valueOf()).toBe(Date.UTC(2024, 5, 15, 10, 0, 0));
    });
});
