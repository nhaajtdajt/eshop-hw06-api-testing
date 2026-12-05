# Pseudocode theo sơ đồ bộ sinh test HW06

[Sơ đồ thiết kế](test-generator-diagram.png)

Đầu vào gồm đặc tả API, yêu cầu FR/SEC, endpoint ba Pool và cấu hình fixture. Mỗi ca lưu mã, nguồn yêu cầu, tiền điều kiện, request, trạng thái mong đợi và căn cứ của kỳ vọng.

```text
generate_and_review(api_spec, requirements, assigned_endpoints, fixtures):
    # B1. Trích xuất hợp đồng và ánh xạ yêu cầu
    contracts = extract_methods_inputs_auth_and_examples(api_spec, assigned_endpoints)
    contracts = link_fr_sec_and_state_rules(contracts, requirements)
    assumptions = flag_missing_status_schema_and_state_rules(contracts)

    repeat:
        # B2. Sinh ca nháp theo miền, trạng thái, truy cập và schema
        drafts = propose_cases(contracts, assumptions)
        add_state_cases_with_read_back(drafts)
        add_documented_access_policy_checks(drafts, fixtures)

        # B3. Khử trùng và lưu đường dẫn đến nguồn yêu cầu
        drafts = deduplicate(drafts, key=(endpoint, input_class, precondition, expected_result))
        keep_case_with_observable_postcondition(drafts)
        assign_case_ids_and_link_source(drafts)

        # B4. Sinh viên duyệt kỳ vọng, sửa và bổ sung ca riêng
        reviews, student_cases = collect_student_review(drafts)
        apply_student_corrections(drafts, reviews)
        move_unresolved_oracles_to_exploratory_observations(assumptions)
        if still_requires_revision(drafts, reviews):
            continue

        # B5. Kiểm tra fixture và xuất các tệp dùng trước khi chạy
        approved = validate_fixtures_headers_and_postconditions(drafts, student_cases, fixtures)
        export_review_sheet(approved, reviews, assumptions)
        collection = export_postman_collection(approved, fixtures)

        # B6. Chạy Newman và đối chiếu sai lệch với yêu cầu
        evidence = run_newman_on_isolated_localhost(collection)
        verify_student_id_header_on_every_request(evidence)
        export_results_json_and_html(evidence)
        defects, ambiguous_checks = compare_results_to_documented_oracles(evidence, contracts)
        if requires_student_correction(ambiguous_checks):
            attach_review_notes(drafts, ambiguous_checks)
            go_to_step(B4)
        else:
            return approved, assumptions, evidence, defects
```

Tệp Excel và collection được tạo ở B5. B6 tạo `results.json`, báo cáo HTML và bằng chứng bug. Các kỳ vọng chưa được đặc tả vẫn được lưu làm quan sát, với nguồn và lý do để người duyệt xem lại.
