# Bản nháp pseudocode · Bộ sinh ca kiểm thử API

Đầu vào là API spec, các mục FR/SEC liên quan và danh sách endpoint được giao. Đầu ra gồm ca nháp truy vết được về yêu cầu, danh sách giả định và collection sinh từ ca đã duyệt. Bản nháp cần được sinh viên điều chỉnh để khớp sơ đồ tự thiết kế.

```text
generate_tests(api_spec, fr_sec, assigned_endpoints):
    contracts = extract_methods_inputs_auth_and_examples(api_spec, assigned_endpoints)
    for contract in contracts:
        rules = link_requirements(fr_sec, contract)
        unresolved = find_unspecified_status_schema_and_state(rules, contract)
        partitions = partition_each_input(contract.inputs, rules)
        transitions = map_preconditions_actions_and_postconditions(rules)

        drafts = request_ai_cases(contract, partitions, transitions)
        drafts += request_ai_schema_and_access_checks(contract, rules)
        drafts = identify_duplicates_and_missing_oracles(drafts)
        export_review_sheet(drafts, unresolved)

    reviewed = collect_student_reviews_and_student_cases()
    executable = validate_fixture_and_oracle_references(reviewed)
    return export_collection_and_traceability(executable)
```

Quyết định cần chốt với sơ đồ của sinh viên gồm lúc dừng để giải quyết giả định, cách coi hai ca là trùng, và bước xử lý lại nếu kết quả thực thi làm lộ một oracle sai.
