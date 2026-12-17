# Procedures

The `jacon_procedures` addon manages Procedure records and their related Office Documents. Documents
are stored and versioned by `jacon_office` and edited with the existing ONLYOFFICE integration.

Each Procedure has a generated code, name, type, owner, effective date, status, and description.
Marking a Procedure Obsolete locks its Office Documents against additions and edits.
Procedure Types are managed under Procedures > Configuration > Procedure Types.

Install `jacon_procedures` after `jacon_office`. Focused tests can be run with:

```text
--test-tags /jacon_procedures
```
