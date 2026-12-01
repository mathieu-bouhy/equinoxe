export interface BoardValues {revenue:number;personnel:number;cars:number}
export interface BoardDepartment extends BoardValues {key:string;label:string;revenueShare:number|null;personnelRate:number|null;loadedRate:number|null}
export interface BoardYear {
 year:number;projected:boolean;factor:number;through:string;total:BoardValues;departments:BoardDepartment[];
 workforce:{direct:number;indirect:number;unclassified:number;directShare:number|null;indirectShare:number|null;missingCosts:number;missingDates:number};
}
export interface BoardPayrollMonth {month:string;status:'detected'|'missing'|'unverified';evidence:string[];inPeriod:boolean}
export interface BoardPresentationReport {
 lastClosedMonth:string;generatedAt:string;years:BoardYear[];warnings:string[];payroll:BoardPayrollMonth[];
 carAccounts:Array<{code:string;label:string;values:Record<string,number>}>;
}
