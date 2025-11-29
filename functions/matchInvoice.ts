import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { file_url, payments, supplier_name } = await req.json();

        if (!file_url || !payments) {
            return Response.json({ error: 'Missing file_url or payments' }, { status: 400 });
        }

        // Use LLM to analyze
        const prompt = `
        I have an invoice file and a list of payments for supplier "${supplier_name || 'unknown'}".
        Your task is to find if this invoice corresponds to any of the existing payments.
        
        Here are the payments:
        ${JSON.stringify(payments.map((p, i) => ({ index: i, amount: p.amount, date: p.date, reference: p.reference })))}

        Analyze the invoice image/file provided.
        1. Extract the total amount, invoice date, and invoice number.
        2. Compare with the payments list.
        3. A match is valid if:
           - Amounts are identical (or very close, e.g. rounding differences).
           - Dates are reasonably close.
        
        Return a JSON object with:
        - "match_index": the index of the matching payment in the provided list, or -1 if no match found.
        - "confidence": "high", "medium", or "low".
        - "reasoning": a short explanation.
        - "extracted_data": { "amount": number, "date": string, "invoice_number": string }
        `;

        const aiRes = await base44.integrations.Core.InvokeLLM({
            prompt: prompt,
            file_urls: [file_url],
            response_json_schema: {
                type: "object",
                properties: {
                    match_index: { type: "integer" },
                    confidence: { type: "string", enum: ["high", "medium", "low"] },
                    reasoning: { type: "string" },
                    extracted_data: {
                        type: "object",
                        properties: {
                            amount: { type: "number" },
                            date: { type: "string" },
                            invoice_number: { type: "string" }
                        }
                    }
                }
            }
        });

        return Response.json(aiRes);

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});