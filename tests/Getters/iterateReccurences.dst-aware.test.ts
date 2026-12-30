import {parseRecurrence} from "../../src/Parser/parseValues";
import iterateReccurences from "../../src/Getters/iterateReccurences";
import {DateTime, DateTimeClass, UTCDateTime} from "../../src/Parser/ValueTypes/DateTime";

describe('iterateReccurences across host DST transitions', () => {
    it('daily UTC recurrence keeps its hour across host DST', () => {
        // March 28 is the 2027 spring-forward transition in Europe/Berlin.
        const occurrences = [...iterateReccurences(
            parseRecurrence('FREQ=DAILY;COUNT=3'),
            {
                DTSTART: new DateTimeClass(new Date('2027-03-27T14:00:00Z'), false, true, undefined) as UTCDateTime,
                VTIMEZONE: null,
            },
        )];

        expect(occurrences).toEqual([
            new Date('2027-03-27T14:00:00Z'),
            new Date('2027-03-28T14:00:00Z'),
            new Date('2027-03-29T14:00:00Z'),
        ]);
    });

    it('inherits 02:15:30 after scanning across the spring-forward gap', () => {
        const occurrences = [...iterateReccurences(
            parseRecurrence('FREQ=YEARLY;BYDAY=14SU;COUNT=2'),
            {
                DTSTART: new DateTimeClass(new Date('2023-04-02T02:15:30'), false, false, undefined) as DateTime,
                VTIMEZONE: null,
            },
        )];

        expect(occurrences).toEqual([
            new Date('2023-04-02T00:15:30Z'), // 02:15:30 in Berlin
            new Date('2024-04-07T00:15:30Z'), // 02:15:30 in Berlin
        ]);
    });

    it('keeps the inherited time when a monthly period starts in a spring-forward gap', () => {
        // In Berlin, April 1, 1940 skipped 02:30, but April 15 had a valid 02:30.
        const occurrences = [...iterateReccurences(
            parseRecurrence('FREQ=MONTHLY;COUNT=3'),
            {
                DTSTART: new DateTimeClass(new Date('1940-03-15T02:30:00'), false, false, undefined) as DateTime,
                VTIMEZONE: null,
            },
        )];

        expect(occurrences).toEqual([
            new Date('1940-03-15T01:30:00Z'),
            new Date('1940-04-15T00:30:00Z'),
            new Date('1940-05-15T00:30:00Z'),
        ]);
    });
});
