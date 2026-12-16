def migrate(cr, version):
    cr.execute("""
        ALTER TABLE jacon_procedure
        ADD COLUMN IF NOT EXISTS procedure_type_legacy VARCHAR
    """)
    cr.execute("""
        UPDATE jacon_procedure
           SET procedure_type_legacy = procedure_type
         WHERE procedure_type_legacy IS NULL
    """)
