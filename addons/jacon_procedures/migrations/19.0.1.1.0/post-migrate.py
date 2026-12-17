TYPE_NAMES = {
    'sop': 'Standard Operating Procedure',
    'work_instruction': 'Work Instruction',
    'policy': 'Policy',
    'form': 'Form',
    'manual': 'Manual',
    'other': 'Other',
}


def migrate(cr, version):
    for old_value, type_name in TYPE_NAMES.items():
        cr.execute("""
            UPDATE jacon_procedure AS p
               SET procedure_type_id = t.id
              FROM jacon_procedure_type AS t
             WHERE p.procedure_type_legacy = %s
               AND t.name = %s
               AND p.procedure_type_id IS NULL
        """, (old_value, type_name))

    cr.execute("""
        SELECT array_agg(DISTINCT procedure_type_legacy)
          FROM jacon_procedure
         WHERE procedure_type_legacy IS NOT NULL
           AND procedure_type_id IS NULL
    """)
    unmapped_values = cr.fetchone()[0]
    if unmapped_values:
        raise ValueError("Unmapped Procedure Types during upgrade: %s" % ', '.join(unmapped_values))

    cr.execute("ALTER TABLE jacon_procedure DROP COLUMN IF EXISTS procedure_type")
    cr.execute("ALTER TABLE jacon_procedure DROP COLUMN IF EXISTS procedure_type_legacy")
