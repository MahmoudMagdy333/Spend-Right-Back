# Arabic Receipt Scanning Guide

The Tabscanner API now supports scanning Arabic receipts! 🇸🇦

## How to Use

### API Endpoint
`POST /api/receipts/upload`

### Request Parameters

**File Upload:**
- Field name: `receiptImage`
- Supported formats: JPG, PNG
- Max size: 5MB

**Optional Body Parameters:**
```json
{
  "language": "ar",        // Language code: 'ar' for Arabic, 'en' for English, 'auto' for auto-detect (default)
  "category": "Food & Dining",
  "notes": "Optional notes",
  "tags": "tag1,tag2"
}
```

### Supported Languages

The API supports multiple languages through the `language` parameter:

- `auto` - Automatic language detection (default)
- `ar` - Arabic
- `en` - English
- `zh` - Chinese
- `es` - Spanish
- `fr` - French
- `de` - German
- `it` - Italian
- `ja` - Japanese
- `ko` - Korean
- `pt` - Portuguese
- `ru` - Russian

### Arabic Category Detection

The system automatically categorizes receipts based on Arabic merchant names:

- **Food & Dining**: مطعم, مقهى, كافيه, طعام, بيتزا
- **Transport**: نقل, مواصلات, بنزين, وقود
- **Shopping**: تسوق, سوبر ماركت, هايبر ماركت
- **Entertainment**: سينما, مسرح, ترفيه
- **Utilities**: كهرباء, ماء, مياه, إنترنت, انترنت
- **Healthcare**: صيدلية, مستشفى, عيادة, طبي

## Example Usage

### Using cURL (Arabic Receipt)

```bash
curl -X POST http://localhost:5000/api/receipts/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "receiptImage=@arabic-receipt.jpg" \
  -F "language=ar"
```

### Using cURL (Auto-detect)

```bash
curl -X POST http://localhost:5000/api/receipts/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "receiptImage=@receipt.jpg" \
  -F "language=auto"
```

### Using JavaScript (Fetch API)

```javascript
const formData = new FormData();
formData.append('receiptImage', fileInput.files[0]);
formData.append('language', 'ar'); // Arabic

const response = await fetch('http://localhost:5000/api/receipts/upload', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`
  },
  body: formData
});

const result = await response.json();
console.log('Receipt data:', result);
```

### Using Postman

1. Create a new POST request to `http://localhost:5000/api/receipts/upload`
2. Add Authorization header: `Bearer YOUR_JWT_TOKEN`
3. In Body tab, select `form-data`
4. Add key `receiptImage` with type `File` and upload your image
5. Add key `language` with value `ar` for Arabic
6. Send the request

## Response Format

```json
{
  "success": true,
  "message": "Receipt uploaded and processed successfully",
  "data": {
    "_id": "receipt_id",
    "merchant": {
      "name": "مطعم الشرق الأوسط",
      "address": "123 شارع الملك فهد",
      "phone": "+966123456789"
    },
    "date": "2025-12-11T10:30:00.000Z",
    "total": 150.50,
    "subtotal": 135.00,
    "tax": 15.50,
    "category": "Food & Dining",
    "currency": "SAR",
    "items": [
      {
        "description": "شاورما",
        "quantity": 2,
        "unitPrice": 25.00,
        "totalPrice": 50.00
      },
      {
        "description": "عصير برتقال",
        "quantity": 3,
        "unitPrice": 10.00,
        "totalPrice": 30.00
      }
    ],
    "status": "Processed"
  }
}
```

## Tips for Best Results

1. **Image Quality**: Ensure the receipt is well-lit and in focus
2. **Language Parameter**: 
   - Use `ar` for Arabic-only receipts
   - Use `auto` for mixed language receipts
   - Use `en` for English-only receipts
3. **File Format**: JPG or PNG (PNG recommended for better quality)
4. **Orientation**: Keep the receipt straight and properly aligned

## Troubleshooting

**Receipt not processing correctly?**
- Try using `language: "auto"` to let the API auto-detect
- Ensure the image is clear and not blurry
- Check that the receipt text is readable in the image

**Getting error 405?**
- Make sure you're uploading JPG or PNG files only

**Getting error 401?**
- Check that you have sufficient Tabscanner API credits

## Notes

- The Tabscanner API automatically detects Arabic text when using `language: "ar"` or `language: "auto"`
- Mixed language receipts (Arabic + English) are supported with auto-detection
- Category suggestions work for both Arabic and English merchant names
