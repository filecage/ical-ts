import Component, {Context} from "./Component";
import {ICS} from "../../ICS";

export default abstract class TimezoneDefinitionBase extends Component<ICS.TimezoneDefinition> {

    constructor() {
        super([]);
    }

    build (context: Context) : ICS.TimezoneDefinition {
        return {
            TZOFFSETFROM: this.pickOrThrow(context, 'TZOFFSETFROM'),
            TZOFFSETTO: this.pickOrThrow(context, 'TZOFFSETTO'),
            TZNAME: this.pick(context, 'TZNAME'),
            DTSTART: this.pickOrThrow(context, 'DTSTART'),
            RRULE: this.pick(context, 'RRULE'),
            RDATE: this.pick(context, 'RDATE'),
            ...this.pickNonStandardProperties(context),
        };
    }
}