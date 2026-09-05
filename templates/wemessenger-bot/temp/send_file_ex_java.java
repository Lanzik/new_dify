fun uploadFile(fileUpload: ByteArray, fileName: String, mediaType: String): String? {
        logger.info("method: {}", "upload File")

        try {
            val token: String? = getFileToken()

            if (token != "null") {
                val client = OkHttpClient()

                val requestBody = MultipartBody.Builder()
                    .setType(MultipartBody.FORM)
                    .addFormDataPart(
                        "file",
                        fileName,
                        fileUpload.toRequestBody(mediaType.toMediaTypeOrNull())
                    )
                    .build()

                val request = Request.Builder()
                    .url(fileUploadAddress)
                    .header("Authorization", token!!)
                    .post(requestBody)
                    .build()

                client.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) {
                        logger.error("Error response with status: ${response.code}")
                        return null
                    }

                    val body = response.body?.string() ?: return null

                    return extractFileInfo(body)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
            logger.error("uploadFile Error: ${e.message}")
        }

        return null
    }private fun getFileToken(): String? {
        val requestBody =
            JsonFormat.printer().print(GetAuthTokenReq.newBuilder().setToken(token))
                .toRequestBody("application/json".toMediaType())
        val request = Request.Builder()
            .url(authReqUrl)
            .post(requestBody)
            .build()
        try {
            val response = OkHttpClient().newCall(request).execute()
            if (response.isSuccessful) {
                val getAuthTokenRes = GetAuthTokenRes.newBuilder()
                val responseBody = response.body?.string()
                if (responseBody != null) {
                    JsonFormat.parser().merge(responseBody, getAuthTokenRes)
                    return getAuthTokenRes.jwtToken
                }
            } else {
                logger.error("Failed to get upload file token, status: ${response.code}")
            }
        } catch (e: IOException) {
            logger.error("Error while getting upload file token", e)
        }

        return null
    }